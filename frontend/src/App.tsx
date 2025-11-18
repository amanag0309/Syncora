import { BrowserRouter, Routes, Route, Navigate } from "react-router-dom";
import { AuthProvider, useAuth } from "@/contexts/AuthContext";
import { Toaster } from "@/components/ui/sonner";
import Login from "@/pages/Login";
import CustomerHome from "@/pages/customer/Home";
import StoreProducts from "@/pages/customer/StoreProducts";
import ProductDetail from "@/pages/customer/ProductDetail";
import Cart from "@/pages/customer/Cart";
import Checkout from "@/pages/customer/Checkout";
import OrderHistory from "@/pages/customer/OrderHistory";
import SellerDashboard from "@/pages/seller/Dashboard";
import SellerInventory from "@/pages/seller/Inventory";
import SellerOrders from "@/pages/seller/Orders";
import SellerPromotions from "@/pages/seller/Promotions";
import AdminDashboard from "@/pages/admin/Dashboard";
import AdminCompanies from "@/pages/admin/Companies";
import AdminStores from "@/pages/admin/Stores";
import "@/App.css";

const ProtectedRoute = ({ children, allowedRoles }: { children: React.ReactNode; allowedRoles: string[] }) => {
  const { user, loading } = useAuth();

  if (loading) {
    return (
      <div className="flex items-center justify-center min-h-screen">
        <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-indigo-600"></div>
      </div>
    );
  }

  if (!user) {
    return <Navigate to="/login" />;
  }

  if (!allowedRoles.includes(user.role)) {
    return <Navigate to="/login" />;
  }

  return <>{children}</>;
};

function AppRoutes() {
  const { user } = useAuth();

  return (
    <Routes>
      <Route path="/login" element={user ? <Navigate to={user.role === "customer" ? "/" : `/${user.role}`} /> : <Login />} />
      
      {/* Customer routes */}
      <Route path="/" element={<ProtectedRoute allowedRoles={["customer"]}><CustomerHome /></ProtectedRoute>} />
      <Route path="/store/:storeId" element={<ProtectedRoute allowedRoles={["customer"]}><StoreProducts /></ProtectedRoute>} />
      <Route path="/product/:productId" element={<ProtectedRoute allowedRoles={["customer"]}><ProductDetail /></ProtectedRoute>} />
      <Route path="/cart" element={<ProtectedRoute allowedRoles={["customer"]}><Cart /></ProtectedRoute>} />
      <Route path="/checkout" element={<ProtectedRoute allowedRoles={["customer"]}><Checkout /></ProtectedRoute>} />
      <Route path="/orders" element={<ProtectedRoute allowedRoles={["customer"]}><OrderHistory /></ProtectedRoute>} />
      
      {/* Seller routes */}
      <Route path="/seller" element={<ProtectedRoute allowedRoles={["seller"]}><SellerDashboard /></ProtectedRoute>} />
      <Route path="/seller/inventory" element={<ProtectedRoute allowedRoles={["seller"]}><SellerInventory /></ProtectedRoute>} />
      <Route path="/seller/orders" element={<ProtectedRoute allowedRoles={["seller"]}><SellerOrders /></ProtectedRoute>} />
      <Route path="/seller/promotions" element={<ProtectedRoute allowedRoles={["seller"]}><SellerPromotions /></ProtectedRoute>} />
      
      {/* Admin routes */}
      <Route path="/admin" element={<ProtectedRoute allowedRoles={["admin"]}><AdminDashboard /></ProtectedRoute>} />
      <Route path="/admin/companies" element={<ProtectedRoute allowedRoles={["admin"]}><AdminCompanies /></ProtectedRoute>} />
      <Route path="/admin/stores" element={<ProtectedRoute allowedRoles={["admin"]}><AdminStores /></ProtectedRoute>} />
    </Routes>
  );
}

function App() {
  return (
    <AuthProvider>
      <BrowserRouter>
        <AppRoutes />
        <Toaster position="top-right" />
      </BrowserRouter>
    </AuthProvider>
  );
}

export default App;
