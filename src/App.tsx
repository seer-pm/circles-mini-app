import { BrowserRouter, Routes, Route } from 'react-router-dom';
import Home from './pages/Home';
import MarketPage from './pages/MarketPage';

function App() {
  return (
    <BrowserRouter>
      <Routes>
        <Route path="/" element={<Home />} />
        <Route path="/markets/:chainId/:marketId" element={<MarketPage />} />
      </Routes>
    </BrowserRouter>
  );
}

export default App;
