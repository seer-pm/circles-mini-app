import { BrowserRouter, Routes, Route } from 'react-router-dom';
import CirclesAutoConnect from './components/CirclesAutoConnect';
import Home from './pages/Home';
import MarketPage from './pages/MarketPage';

function App() {
  return (
    <BrowserRouter>
      <CirclesAutoConnect />
      <Routes>
        <Route path="/" element={<Home />} />
        <Route path="/markets/:chainId/:marketId" element={<MarketPage />} />
      </Routes>
    </BrowserRouter>
  );
}

export default App;
