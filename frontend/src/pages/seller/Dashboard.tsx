import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { useAuth, useAxios } from "@/contexts/AuthContext";
import { Button } from "@/components/ui/Button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/Card";
import { Package, DollarSign, ShoppingBag, AlertTriangle, LogOut, TrendingUp } from "lucide-react";
import { toast } from "sonner";

interface Analytics {
  total_orders: number;
  total_revenue: number;
  total_products: number;
  low_stock_count: number;
  low_stock_products: Array<{ id: string; name: string; stock: number }>;
  best_sellers: Array<{ name: string; quantity: number; revenue: number }>;
  status_breakdown: Record<string, number>;
}

export default function SellerDashboard() {
  const { user, logout } = useAuth();
  const axios = useAxios();
  const navigate = useNavigate();
  const [analytics, setAnalytics] = useState<Analytics | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    loadAnalytics();

    // Listen for real-time updates
    const handleWSMessage = (event: any) => {
      const message = event.detail;
      if (message.type === "new_order" || message.type === "inventory_updated") {
        loadAnalytics();
      }
    };

    window.addEventListener('ws-message', handleWSMessage);
    return () => window.removeEventListener('ws-message', handleWSMessage);
  }, []);

  const loadAnalytics = async () => {
    try {
      const response = await axios.get("/analytics/seller");
      setAnalytics(response.data);
    } catch (error) {
      toast.error("Failed to load analytics");
    } finally {
      setLoading(false);
    }
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center min-h-screen">
        <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-indigo-600"></div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gray-50">
      {/* Header */}
      <header className="bg-white shadow-sm border-b">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-4">
          <div className="flex items-center justify-between">
            <div>
              <h1 className="text-2xl font-bold text-gray-900">Seller Dashboard</h1>
              <p className="text-sm text-gray-600">Welcome, {user?.full_name}</p>
            </div>
            <div className="flex items-center space-x-4">
              <Button variant="outline" onClick={() => navigate("/seller/inventory")} data-testid="inventory-nav">
                Inventory
              </Button>
              <Button variant="outline" onClick={() => navigate("/seller/orders")} data-testid="orders-nav">
                Orders
              </Button>
              <Button variant="outline" onClick={() => navigate("/seller/promotions")} data-testid="promotions-nav">
                Promotions
              </Button>
              <Button variant="ghost" onClick={logout} data-testid="logout-btn">
                <LogOut className="w-4 h-4" />
              </Button>
            </div>
          </div>
        </div>
      </header>

      {/* Main Content */}
      <main className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
        {/* KPI Cards */}
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6 mb-8">
          <Card data-testid="kpi-orders">
            <CardHeader className="flex flex-row items-center justify-between pb-2">
              <CardTitle className="text-sm font-medium text-gray-600">Total Orders</CardTitle>
              <ShoppingBag className="w-5 h-5 text-indigo-600" />
            </CardHeader>
            <CardContent>
              <div className="text-3xl font-bold text-gray-900">{analytics?.total_orders || 0}</div>
            </CardContent>
          </Card>

          <Card data-testid="kpi-revenue">
            <CardHeader className="flex flex-row items-center justify-between pb-2">
              <CardTitle className="text-sm font-medium text-gray-600">Total Revenue</CardTitle>
              <DollarSign className="w-5 h-5 text-green-600" />
            </CardHeader>
            <CardContent>
              <div className="text-3xl font-bold text-gray-900">${(analytics?.total_revenue || 0).toFixed(2)}</div>
            </CardContent>
          </Card>

          <Card data-testid="kpi-products">
            <CardHeader className="flex flex-row items-center justify-between pb-2">
              <CardTitle className="text-sm font-medium text-gray-600">Total Products</CardTitle>
              <Package className="w-5 h-5 text-blue-600" />
            </CardHeader>
            <CardContent>
              <div className="text-3xl font-bold text-gray-900">{analytics?.total_products || 0}</div>
            </CardContent>
          </Card>

          <Card data-testid="kpi-low-stock">
            <CardHeader className="flex flex-row items-center justify-between pb-2">
              <CardTitle className="text-sm font-medium text-gray-600">Low Stock Alerts</CardTitle>
              <AlertTriangle className="w-5 h-5 text-red-600" />
            </CardHeader>
            <CardContent>
              <div className="text-3xl font-bold text-gray-900">{analytics?.low_stock_count || 0}</div>
            </CardContent>
          </Card>
        </div>

        <div className="grid lg:grid-cols-2 gap-6">
          {/* Best Sellers */}
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center">
                <TrendingUp className="w-5 h-5 mr-2" />
                Best Sellers
              </CardTitle>
            </CardHeader>
            <CardContent>
              {analytics?.best_sellers && analytics.best_sellers.length > 0 ? (
                <div className="space-y-4">
                  {analytics.best_sellers.map((item, idx) => (
                    <div key={idx} className="flex items-center justify-between" data-testid={`best-seller-${idx}`}>
                      <div>
                        <p className="font-medium text-gray-900">{item.name}</p>
                        <p className="text-sm text-gray-600">{item.quantity} units sold</p>
                      </div>
                      <p className="font-bold text-indigo-600">${item.revenue.toFixed(2)}</p>
                    </div>
                  ))}
                </div>
              ) : (
                <p className="text-gray-600 text-center py-4">No sales yet</p>
              )}
            </CardContent>
          </Card>

          {/* Low Stock Products */}
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center">
                <AlertTriangle className="w-5 h-5 mr-2 text-red-600" />
                Low Stock Alerts
              </CardTitle>
            </CardHeader>
            <CardContent>
              {analytics?.low_stock_products && analytics.low_stock_products.length > 0 ? (
                <div className="space-y-3">
                  {analytics.low_stock_products.map((product) => (
                    <div key={product.id} className="flex items-center justify-between p-3 bg-red-50 rounded-lg" data-testid={`low-stock-${product.id}`}>
                      <p className="font-medium text-gray-900">{product.name}</p>
                      <span className="px-2 py-1 bg-red-200 text-red-800 rounded text-sm font-semibold">
                        {product.stock} left
                      </span>
                    </div>
                  ))}
                </div>
              ) : (
                <p className="text-gray-600 text-center py-4">All products well stocked</p>
              )}
            </CardContent>
          </Card>

          {/* Order Status Breakdown */}
          <Card className="lg:col-span-2">
            <CardHeader>
              <CardTitle>Order Status Breakdown</CardTitle>
            </CardHeader>
            <CardContent>
              {analytics?.status_breakdown && Object.keys(analytics.status_breakdown).length > 0 ? (
                <div className="grid grid-cols-2 md:grid-cols-5 gap-4">
                  {Object.entries(analytics.status_breakdown).map(([status, count]) => (
                    <div key={status} className="text-center p-4 bg-gray-50 rounded-lg" data-testid={`status-${status}`}>
                      <p className="text-2xl font-bold text-gray-900">{count}</p>
                      <p className="text-sm text-gray-600 capitalize">{status}</p>
                    </div>
                  ))}
                </div>
              ) : (
                <p className="text-gray-600 text-center py-4">No orders yet</p>
              )}
            </CardContent>
          </Card>
        </div>
      </main>
    </div>
  );
}
