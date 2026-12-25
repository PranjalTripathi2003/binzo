import HomePage from "./pages/HomePage";
import { Routes, Route, Navigate } from "react-router-dom";
import OrdersPage from "./pages/OrdersPage";
import ProductDetailsPage from "./pages/ProductDetailsPage";
import AdminPage from "./pages/AdminPage";
import OrderDetailsPage from "./pages/OrderDetailsPage";
import GoogleAuthCallbackPage from "./pages/GoogleAuthCallbackPage";
import ShoppingAssistant from "./components/ShoppingAssistant/ShoppingAssistant";

function App() {
  return (
    <>
      <Routes>
        <Route path="/auth/callback" element={<GoogleAuthCallbackPage />} />
        <Route path="/" element={<HomePage />} />
        <Route path="/orders/:section?" element={<OrdersPage />} />
        <Route path="/product/:id" element={<ProductDetailsPage />} />
        <Route path="/admin" element={<AdminPage />} />
        <Route path="/order/:id" element={<OrderDetailsPage />} />
        <Route path="/assistant" element={<Navigate to="/" replace />} />
      </Routes>
      <ShoppingAssistant />
    </>
  );
}

export default App;
