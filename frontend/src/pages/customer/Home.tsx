import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { useAuth, useAxios } from "@/contexts/AuthContext";
import { Button } from "@/components/ui/Button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/Card";
import { ShoppingCart, MapPin, LogOut, Package } from "lucide-react";
import { toast } from "sonner";

interface Store {
  id: string;
  name: string;
  address: string;
  city: string;
  phone: string;
  company_id: string;
}

export default function CustomerHome() {
  const { user, logout } = useAuth();
  const axios = useAxios();
  const navigate = useNavigate();
  const [stores, setStores] = useState<Store[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    loadStores();
  }, []);

  const loadStores = async () => {
    try {
      const response = await axios.get("/stores");
      setStores(response.data);
    } catch (error) {
      toast.error("Failed to load stores");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-gray-50">
      {/* Header */}
      <header className="bg-white shadow-sm border-b">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-4">
          <div className="flex items-center justify-between">
            <div className="flex items-center space-x-3">
              <div className="p-2 bg-indigo-600 rounded-lg">
                <Package className="w-6 h-6 text-white" />
              </div>
              <div>
                <h1 className="text-2xl font-bold text-gray-900">Syncora</h1>
                <p className="text-sm text-gray-600">Welcome, {user?.full_name}</p>
              </div>
            </div>
            <div className="flex items-center space-x-4">
              <Button
                variant="outline"
                onClick={() => navigate("/cart")}
                data-testid="cart-btn"
              >
                <ShoppingCart className="w-4 h-4 mr-2" />
                Cart
              </Button>
              <Button
                variant="outline"
                onClick={() => navigate("/orders")}
                data-testid="orders-btn"
              >
                Orders
              </Button>
              <Button variant="ghost" onClick={logout} data-testid="logout-btn">
                <LogOut className="w-4 h-4" />
              </Button>
            </div>
          </div>
        </div>
      </header>

      {/* Main Content */}
      <main className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12">
        <div className="mb-8">
          <h2 className="text-3xl font-bold text-gray-900 mb-2">Browse Stores</h2>
          <p className="text-gray-600">Discover products from local retailers</p>
        </div>

        {loading ? (
          <div className="flex justify-center py-12">
            <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-indigo-600"></div>
          </div>
        ) : stores.length === 0 ? (
          <Card>
            <CardContent className="py-12 text-center">
              <p className="text-gray-600">No stores available yet</p>
            </CardContent>
          </Card>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {stores.map((store) => (
              <Card
                key={store.id}
                className="hover:shadow-lg transition-shadow cursor-pointer"
                onClick={() => navigate(`/store/${store.id}`)}
                data-testid={`store-card-${store.id}`}
              >
                <CardHeader>
                  <CardTitle className="text-xl">{store.name}</CardTitle>
                  <CardDescription className="flex items-start space-x-2">
                    <MapPin className="w-4 h-4 mt-0.5 flex-shrink-0" />
                    <span>{store.address}, {store.city}</span>
                  </CardDescription>
                </CardHeader>
                <CardContent>
                  <p className="text-sm text-gray-600">{store.phone}</p>
                  <Button className="w-full mt-4" data-testid={`browse-store-${store.id}`}>
                    Browse Products
                  </Button>
                </CardContent>
              </Card>
            ))}
          </div>
        )}
      </main>
    </div>
  );
}
