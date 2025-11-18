import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { useAuth, useAxios } from "@/contexts/AuthContext";
import { Button } from "@/components/ui/Button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/Card";
import { ArrowLeft, CheckCircle, XCircle } from "lucide-react";
import { toast } from "sonner";

interface Order {
  id: string;
  customer_name: string;
  customer_email: string;
  items: Array<{ product_name: string; quantity: number; price: number }>;
  total: number;
  status: string;
  pickup_time: string;
  created_at: string;
}

export default function SellerOrders() {
  const axios = useAxios();
  const navigate = useNavigate();
  const [orders, setOrders] = useState<Order[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    loadOrders();

    // Listen for new orders
    const handleWSMessage = (event: any) => {
      const message = event.detail;
      if (message.type === "new_order") {
        toast.success("New order received!");
        loadOrders();
      }
    };

    window.addEventListener('ws-message', handleWSMessage);
    return () => window.removeEventListener('ws-message', handleWSMessage);
  }, []);

  const loadOrders = async () => {
    try {
      const response = await axios.get("/orders");
      setOrders(response.data);
    } catch (error) {
      toast.error("Failed to load orders");
    } finally {
      setLoading(false);
    }
  };

  const updateStatus = async (orderId: string, status: string) => {
    try {
      await axios.put(`/orders/${orderId}/status`, { status });
      toast.success(`Order ${status}`);
      loadOrders();
    } catch (error) {
      toast.error("Failed to update order status");
    }
  };

  const pendingOrders = orders.filter((o) => o.status === "pending");
  const activeOrders = orders.filter((o) => ["approved", "ready"].includes(o.status));
  const completedOrders = orders.filter((o) => ["completed", "cancelled"].includes(o.status));

  if (loading) {
    return (
      <div className="flex items-center justify-center min-h-screen">
        <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-indigo-600"></div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gray-50">
      <header className="bg-white shadow-sm border-b">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-4">
          <Button variant="ghost" onClick={() => navigate("/seller")} data-testid="back-btn">
            <ArrowLeft className="w-4 h-4 mr-2" />
            Back to Dashboard
          </Button>
        </div>
      </header>

      <main className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
        <h1 className="text-3xl font-bold text-gray-900 mb-8">Order Management</h1>

        {/* Pending Orders */}
        <div className="mb-8">
          <h2 className="text-xl font-semibold text-gray-900 mb-4">Pending Approval ({pendingOrders.length})</h2>
          {pendingOrders.length === 0 ? (
            <Card>
              <CardContent className="py-6 text-center text-gray-600">
                No pending orders
              </CardContent>
            </Card>
          ) : (
            <div className="space-y-4">
              {pendingOrders.map((order) => (
                <Card key={order.id} className="border-l-4 border-yellow-500" data-testid={`pending-order-${order.id}`}>
                  <CardHeader>
                    <div className="flex items-center justify-between">
                      <div>
                        <CardTitle className="text-lg">{order.customer_name}</CardTitle>
                        <p className="text-sm text-gray-600">{order.customer_email}</p>
                      </div>
                      <div className="text-right">
                        <p className="text-2xl font-bold text-indigo-600">${order.total.toFixed(2)}</p>
                        <p className="text-sm text-gray-600">{new Date(order.created_at).toLocaleString()}</p>
                      </div>
                    </div>
                  </CardHeader>
                  <CardContent>
                    <div className="space-y-2 mb-4">
                      {order.items.map((item, idx) => (
                        <div key={idx} className="flex justify-between text-sm">
                          <span>{item.quantity}x {item.product_name}</span>
                          <span>${(item.price * item.quantity).toFixed(2)}</span>
                        </div>
                      ))}
                    </div>
                    <div className="flex space-x-2">
                      <Button
                        className="flex-1"
                        onClick={() => updateStatus(order.id, "approved")}
                        data-testid={`approve-${order.id}`}
                      >
                        <CheckCircle className="w-4 h-4 mr-2" />
                        Approve
                      </Button>
                      <Button
                        variant="destructive"
                        className="flex-1"
                        onClick={() => updateStatus(order.id, "cancelled")}
                        data-testid={`reject-${order.id}`}
                      >
                        <XCircle className="w-4 h-4 mr-2" />
                        Reject
                      </Button>
                    </div>
                  </CardContent>
                </Card>
              ))}
            </div>
          )}
        </div>

        {/* Active Orders */}
        <div className="mb-8">
          <h2 className="text-xl font-semibold text-gray-900 mb-4">Active Orders ({activeOrders.length})</h2>
          {activeOrders.length === 0 ? (
            <Card>
              <CardContent className="py-6 text-center text-gray-600">
                No active orders
              </CardContent>
            </Card>
          ) : (
            <div className="space-y-4">
              {activeOrders.map((order) => (
                <Card key={order.id} className="border-l-4 border-blue-500" data-testid={`active-order-${order.id}`}>
                  <CardHeader>
                    <div className="flex items-center justify-between">
                      <div>
                        <CardTitle className="text-lg">{order.customer_name}</CardTitle>
                        <p className="text-sm text-gray-600">{order.customer_email}</p>
                      </div>
                      <div className="text-right">
                        <span className={`px-3 py-1 rounded-full text-sm font-medium ${
                          order.status === "approved" ? "bg-blue-100 text-blue-700" : "bg-green-100 text-green-700"
                        }`}>
                          {order.status === "approved" ? "Preparing" : "Ready for Pickup"}
                        </span>
                        <p className="text-2xl font-bold text-indigo-600 mt-1">${order.total.toFixed(2)}</p>
                      </div>
                    </div>
                  </CardHeader>
                  <CardContent>
                    <div className="space-y-2 mb-4">
                      {order.items.map((item, idx) => (
                        <div key={idx} className="flex justify-between text-sm">
                          <span>{item.quantity}x {item.product_name}</span>
                          <span>${(item.price * item.quantity).toFixed(2)}</span>
                        </div>
                      ))}
                    </div>
                    <p className="text-sm text-gray-600 mb-4">
                      Pickup: {new Date(order.pickup_time).toLocaleString()}
                    </p>
                    {order.status === "approved" && (
                      <Button
                        className="w-full"
                        onClick={() => updateStatus(order.id, "ready")}
                        data-testid={`ready-${order.id}`}
                      >
                        Mark as Ready for Pickup
                      </Button>
                    )}
                    {order.status === "ready" && (
                      <Button
                        className="w-full"
                        onClick={() => updateStatus(order.id, "completed")}
                        data-testid={`complete-${order.id}`}
                      >
                        Mark as Completed
                      </Button>
                    )}
                  </CardContent>
                </Card>
              ))}
            </div>
          )}
        </div>

        {/* Completed Orders */}
        <div>
          <h2 className="text-xl font-semibold text-gray-900 mb-4">Completed ({completedOrders.length})</h2>
          {completedOrders.length === 0 ? (
            <Card>
              <CardContent className="py-6 text-center text-gray-600">
                No completed orders
              </CardContent>
            </Card>
          ) : (
            <div className="space-y-4">
              {completedOrders.slice(0, 5).map((order) => (
                <Card key={order.id} className="opacity-75" data-testid={`completed-order-${order.id}`}>
                  <CardHeader>
                    <div className="flex items-center justify-between">
                      <div>
                        <CardTitle className="text-lg">{order.customer_name}</CardTitle>
                        <p className="text-sm text-gray-600">{new Date(order.created_at).toLocaleDateString()}</p>
                      </div>
                      <div className="text-right">
                        <span className={`px-3 py-1 rounded-full text-sm font-medium ${
                          order.status === "completed" ? "bg-gray-100 text-gray-700" : "bg-red-100 text-red-700"
                        }`}>
                          {order.status}
                        </span>
                        <p className="text-xl font-bold text-gray-600 mt-1">${order.total.toFixed(2)}</p>
                      </div>
                    </div>
                  </CardHeader>
                </Card>
              ))}
            </div>
          )}
        </div>
      </main>
    </div>
  );
}
