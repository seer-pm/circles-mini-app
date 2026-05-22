import type { SupportedChain } from '@seer-pm/sdk';
import {
  Market,
  MarketTypes,
  Token0Token1,
  type PoolHourDatasSets,
  getMarketPoolsPairs,
  getMarketType,
  isOdd,
  swaprGraphQLClient,
  uniswapGraphQLClient,
  getMarketEstimate,
  normalizeOdds,
} from '@seer-pm/sdk';
import {
  Mint_OrderBy,
  OrderDirection,
  getSdk as getSwaprSdk,
} from '@seer-pm/sdk/subgraph/swapr';
import { getSdk as getUniswapSdk } from '@seer-pm/sdk/subgraph/uniswap';
import { subDays } from 'date-fns';
import { formatUnits } from 'viem';
import { gnosis } from 'viem/chains';
import type { ChartData } from './useChartData';

function getNearestRoundedDownTimestamp(timestamp: number, interval: number) {
  return Math.floor(timestamp / interval) * interval;
}

function findClosestLessThanOrEqualToTimestamp(sortedTimestamps: number[], targetTimestamp: number) {
  let left = 0;
  let right = sortedTimestamps.length - 1;
  let result = -1;

  while (left <= right) {
    const mid = Math.floor((left + right) / 2);
    if (sortedTimestamps[mid] <= targetTimestamp) {
      result = mid;
      left = mid + 1;
    } else {
      right = mid - 1;
    }
  }

  return result;
}

function calculateTokenPricesFromSqrtPrice(sqrtPrice: string) {
  const sqrtPriceBigInt = BigInt(sqrtPrice);
  const token0Price = (2n ** 192n * 10n ** 18n) / (sqrtPriceBigInt * sqrtPriceBigInt);
  const token1Price = (sqrtPriceBigInt * sqrtPriceBigInt * 10n ** 18n) / 2n ** 192n;
  return { token0Price, token1Price };
}

function getFirstAndLastTimestamps(
  market: Market,
  interval: number,
  dayCount: number,
  initialEndDate: Date | undefined
) {
  const now = new Date();

  const marketResolvedDate =
    market.payoutReported && market.finalizeTs > 0 ? new Date(market.finalizeTs * 1000) : undefined;

  let endDate = initialEndDate ? (initialEndDate > now ? now : initialEndDate) : now;
  if (marketResolvedDate && marketResolvedDate < endDate) {
    endDate = marketResolvedDate;
  }

  const lastTimestamp = getNearestRoundedDownTimestamp(Math.floor(endDate.getTime() / 1000), interval);

  let firstTimestamp = getNearestRoundedDownTimestamp(
    Math.floor(subDays(new Date(), dayCount).getTime() / 1000),
    interval
  );

  const marketBlockTimestamp = market.blockTimestamp;
  if (marketBlockTimestamp) {
    firstTimestamp = Math.max(getNearestRoundedDownTimestamp(marketBlockTimestamp, interval), firstTimestamp);
  }

  return { firstTimestamp, lastTimestamp };
}

function getTimestamps(firstTimestamp: number, lastTimestamp: number, interval: number) {
  let currentTimestamp = firstTimestamp;
  const timestamps: number[] = [];
  while (currentTimestamp <= lastTimestamp) {
    timestamps.push(currentTimestamp);
    currentTimestamp += interval;
  }

  return Array.from(new Set(timestamps));
}

async function getInitialLiquidityPrice(
  chainId: SupportedChain,
  poolPair: Token0Token1,
  tokenIndex: number
): Promise<number> {
  const graphQLClient =
    chainId === gnosis.id ? swaprGraphQLClient(chainId, 'algebra') : uniswapGraphQLClient(chainId);
  if (!graphQLClient) {
    throw new Error('Subgraph not available');
  }
  const graphQLSdk = chainId === gnosis.id ? getSwaprSdk : getUniswapSdk;

  const { mints } = await graphQLSdk(graphQLClient).GetMints({
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    orderBy: Mint_OrderBy.Timestamp as any,
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    orderDirection: OrderDirection.Asc as any,
    first: 1,
    where: {
      pool_: poolPair,
    },
  });

  if (mints.length === 0) {
    return 0;
  }

  const amount0 = Number.parseFloat(mints[0].amount0);
  const amount1 = Number.parseFloat(mints[0].amount1);

  if (amount0 === 0 || amount1 === 0) {
    return 0;
  }

  const price0Per1 = amount1 / amount0;
  const price1Per0 = amount0 / amount1;
  return tokenIndex === 0 ? Number(price0Per1) : Number(price1Per0);
}

function getGenericMarketData(
  market: Market,
  timestamps: number[],
  poolsPairs: Token0Token1[],
  poolHourDatasSets: PoolHourDatasSets
): ChartData {
  const oddsMapping = timestamps.reduce(
    (acc, timestamp) => {
      const tokenPrices = poolsPairs.map(({ token1 }, tokenIndex) => {
        const poolHourDatas = poolHourDatasSets[tokenIndex];
        const poolHourTimestamps = poolHourDatas.map((x) => x.periodStartUnix);
        const poolHourDataIndex = findClosestLessThanOrEqualToTimestamp(poolHourTimestamps, timestamp);
        const hourData = poolHourDatas[poolHourDataIndex] ?? {};
        let token0Price = hourData.token0Price ?? '0';
        let token1Price = hourData.token1Price ?? '0';
        const sqrtPrice = hourData.sqrtPrice;

        if (token0Price === '0' && token1Price === '0' && sqrtPrice && sqrtPrice !== '0') {
          const { token0Price: _token0Price, token1Price: _token1Price } =
            calculateTokenPricesFromSqrtPrice(sqrtPrice);
          token0Price = formatUnits(_token0Price, 18);
          token1Price = formatUnits(_token1Price, 18);
        }

        return token1.toLocaleLowerCase() > market.collateralToken.toLocaleLowerCase()
          ? Number(token0Price)
          : Number(token1Price);
      });

      const odds = normalizeOdds(tokenPrices);

      if (odds.some((odd) => !isOdd(odd)) || odds.every((odd) => odd === 0)) {
        acc[String(timestamp)] = null;
        return acc;
      }

      acc[String(timestamp)] = odds;
      return acc;
    },
    {} as { [key: string]: number[] | null }
  );

  const filteredTimestamps = timestamps.filter((x) => oddsMapping[String(x)]);

  if (!filteredTimestamps.length) {
    return { chartData: [], timestamps: [] };
  }

  if (getMarketType(market) === MarketTypes.SCALAR) {
    const chartData = [
      {
        name: 'Market Estimate',
        type: 'line',
        data: filteredTimestamps.map((timestamp) => {
          const odds = oddsMapping[String(timestamp)]!;
          const marketEstimate = getMarketEstimate(odds, market);
          return [timestamp, Number(marketEstimate)];
        }),
      },
    ];

    return { chartData, timestamps: filteredTimestamps };
  }

  const chartData = poolsPairs.map((_, tokenIndex) => {
    return {
      name: market.outcomes[tokenIndex],
      type: 'line',
      data: filteredTimestamps.map((timestamp) => {
        const odd = oddsMapping[String(timestamp)]![tokenIndex];
        return [timestamp, Number.isNaN(odd) ? 0 : odd];
      }),
    };
  });

  return { chartData, timestamps: filteredTimestamps };
}

async function getFutarchyMarketData(
  market: Market,
  timestamps: number[],
  poolsPairs: Token0Token1[],
  poolHourDatasSets: PoolHourDatasSets
): Promise<ChartData> {
  const pricesMapping = timestamps.reduce(
    (acc, timestamp) => {
      const tokenPrices = poolsPairs.map((_, tokenIndex) => {
        const poolHourDatas = poolHourDatasSets[tokenIndex];
        const poolHourTimestamps = poolHourDatas.map((x) => x.periodStartUnix);
        const poolHourDataIndex = findClosestLessThanOrEqualToTimestamp(poolHourTimestamps, timestamp);
        const hourData = poolHourDatas[poolHourDataIndex] ?? {};
        let token0Price = hourData.token0Price ?? '0';
        let token1Price = hourData.token1Price ?? '0';
        const sqrtPrice = hourData.sqrtPrice;

        if (token0Price === '0' && token1Price === '0' && sqrtPrice && sqrtPrice !== '0') {
          const { token0Price: _token0Price, token1Price: _token1Price } =
            calculateTokenPricesFromSqrtPrice(sqrtPrice);
          token0Price = formatUnits(_token0Price, 18);
          token1Price = formatUnits(_token1Price, 18);
        }

        return tokenIndex === 1 ? Number(token0Price) : Number(token1Price);
      });

      const yesPrice = tokenPrices[0] > 0 ? 1 / tokenPrices[0] : 0;
      const noPrice = tokenPrices[1] > 0 ? 1 / tokenPrices[1] : 0;

      acc[String(timestamp)] =
        Number.isNaN(yesPrice) || Number.isNaN(noPrice) ? null : [yesPrice, noPrice];
      return acc;
    },
    {} as { [key: string]: number[] | null }
  );

  if (
    timestamps.length > 0 &&
    pricesMapping?.[timestamps[0]]?.[0] === 0 &&
    pricesMapping?.[timestamps[0]]?.[1] === 0
  ) {
    const initialLiquidity = await Promise.all(
      poolsPairs.map((poolPair, tokenIndex) =>
        getInitialLiquidityPrice(market.chainId, poolPair, tokenIndex)
      )
    );

    if (initialLiquidity[0] > 0 || initialLiquidity[1] > 0) {
      pricesMapping[timestamps[0]] = initialLiquidity;
    }
  }

  const filteredTimestamps = timestamps.filter((x) => pricesMapping[String(x)]);

  if (!filteredTimestamps.length) {
    return { chartData: [], timestamps: [] };
  }

  const chartData = ['Yes', 'No'].map((token, tokenIndex) => {
    return {
      name: token,
      type: 'line',
      data: filteredTimestamps.map((timestamp) => {
        const price = pricesMapping[String(timestamp)]![tokenIndex];
        return [timestamp, Number.isNaN(price) ? 0 : price];
      }),
    };
  });

  return { chartData, timestamps: filteredTimestamps };
}

export async function filterChartData(
  market: Market,
  poolHourDatasSets: PoolHourDatasSets,
  dayCount: number,
  interval: number,
  endDate: Date | undefined
): Promise<ChartData> {
  if (!interval) {
    return { chartData: [], timestamps: [] };
  }

  try {
    const poolsPairs = getMarketPoolsPairs(market);
    const { firstTimestamp, lastTimestamp } = getFirstAndLastTimestamps(
      market,
      interval,
      dayCount,
      endDate
    );
    const timestamps = getTimestamps(firstTimestamp, lastTimestamp, interval);

    return filterChartDataByTimestamp(
      market.type === 'Generic'
        ? getGenericMarketData(market, timestamps, poolsPairs, poolHourDatasSets)
        : await getFutarchyMarketData(market, timestamps, poolsPairs, poolHourDatasSets),
      firstTimestamp,
      lastTimestamp
    );
  } catch {
    return { chartData: [], timestamps: [] };
  }
}

function filterChartDataByTimestamp(
  chartData: ChartData,
  firstTimestamp: number,
  lastTimestamp: number
): ChartData {
  const filteredTimestamps = chartData.timestamps.filter(
    (timestamp) => timestamp >= firstTimestamp && timestamp <= lastTimestamp
  );

  if (filteredTimestamps.length === 0) {
    return { chartData: [], timestamps: [] };
  }

  const filteredChartData = chartData.chartData.map((series) => {
    const filteredData = series.data.filter(
      ([timestamp]) => timestamp >= firstTimestamp && timestamp <= lastTimestamp
    );
    return {
      ...series,
      data: filteredData,
    };
  });

  return {
    chartData: filteredChartData,
    timestamps: filteredTimestamps,
  };
}
