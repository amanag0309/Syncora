import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { useAuth, useAxios } from "@/contexts/AuthContext";
import { Button } from "@/components/ui/Button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/Card";
import { ArrowLeft, Clock, CheckCircle, XCircle, Package } from "lucide-react";
import { toast } from "sonner";

interface Order {
  id: string;
  store_name: string;
  items: Array<{ product_name: string; quantity: number; price: number }>;
  total: number;
  status: string;
  pickup_time: string;
  created_at: string;
}

const statusConfig: Record<string, { label: string; color: string; icon: any }> = {
  pending: { label: "Pending", color: "text-yellow-600 bg-yellow-50", icon: Clock },
  approved: { label: "Approved", color: "text-blue-600 bg-blue-50", icon: CheckCircle },
  ready: { label: "Ready for Pickup", color: "text-green-600 bg-green-50", icon: Package },
  completed: { label: "Completed", color: "text-gray-600 bg-gray-50", icon: CheckCircle },
  cancelled: { label: "Cancelled", color: "text-red-600 bg-red-50", icon: XCircle },
};

export default function OrderHistory() {
  const navigate = useNavigate();
  const axios = useAxios();
  const [orders, setOrders] = useState<Order[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    loadOrders();

    // Listen for real-time order updates
    const handleWSMessage = (event: any) => {
      const message = event.detail;
      if (message.type === "order_status_updated") {
        setOrders((prev) =>
          prev.map((o) => (o.id === message.data.id ? message.data : o))
        );
        toast.success(`Order status updated: ${message.data.status}`);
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
          <Button variant="ghost" onClick={() => navigate("/")} data-testid="back-btn">
            <ArrowLeft className="w-4 h-4 mr-2" />
            Back
          </Button>
        </div>
      </header>

      <main className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 py-12">
        <h1 className="text-3xl font-bold text-gray-900 mb-8">Order History</h1>

        {orders.length === 0 ? (
          <Card>
            <CardContent className="py-12 text-center">
              <p className="text-gray-600 mb-4">No orders yet</p>
              <Button onClick={() => navigate("/")} data-testid="start-shopping-btn">
                Start Shopping
              </Button>
            </CardContent>
          </Card>
        ) : (
          <div className="space-y-6">
            {orders.map((order) => {
              const StatusIcon = statusConfig[order.status]?.icon || Clock;
              const statusStyle = statusConfig[order.status]?.color || "text-gray-600 bg-gray-50";
              const statusLabel = statusConfig[order.status]?.label || order.status;

              return (
                <Card key={order.id} data-testid={`order-${order.id}`}>
                  <CardHeader>
                    <div className="flex items-center justify-between">
                      <CardTitle className="text-xl">{order.store_name}</CardTitle>
                      <span className={`flex items-center px-3 py-1 rounded-full text-sm font-medium ${statusStyle}`}>
                        <StatusIcon className="w-4 h-4 mr-1" />
                        {statusLabel}
                      </span>
                    </div>
                    <p className="text-sm text-gray-600">
                      Ordered on {new Date(order.created_at).toLocaleDateString()}
                    </p>
                  </CardHeader>
                  <CardContent>
                    <div className="space-y-2 mb-4">
                      {order.items.map((item, idx) => (
                        <div key={idx} className="flex justify-between text-sm">
                          <span className="text-gray-700">
                            {item.quantity}x {item.product_name}
                          </span>
                          <span className="text-gray-900 font-medium">
                            ${(item.price * item.quantity).toFixed(2)}
                          </span>
                        </div>
                      ))}
                    </div>
                    <div className="border-t pt-4 flex justify-between items-center">
                      <div>
                        <p className="text-sm text-gray-600">Pickup Time</p>
                        <p className="font-medium">{new Date(order.pickup_time).toLocaleString()}</p>
                      </div>
                      <div className="text-right">
                        <p className="text-sm text-gray-600">Total</p>
                        <p className="text-2xl font-bold text-indigo-600">${order.total.toFixed(2)}</p>
                      </div>
                    </div>
                  </CardContent>
                </Card>
              );
            })}
          </div>
        )}
      </main>
    </div>
  );
}
