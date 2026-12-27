import { Route, Routes } from 'react-router';

import AboutPage from '@/pages/about';
import MainPage from '@/pages/main';

export default function App() {
  return (
    <Routes>
      <Route path="/" element={<MainPage />} />
      <Route path="/about" element={<AboutPage />} />
    </Routes>
  );
}
