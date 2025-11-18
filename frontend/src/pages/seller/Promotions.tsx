import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { useAuth, useAxios } from "@/contexts/AuthContext";
import { Button } from "@/components/ui/Button";
import { Input } from "@/components/ui/Input";
import { Label } from "@/components/ui/Label";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/Card";
import { ArrowLeft, Plus, Trash2, Tag } from "lucide-react";
import { toast } from "sonner";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";

interface Promotion {
  id: string;
  title: string;
  description: string;
  discount_percent: number;
  product_ids: string[];
  valid_from: string;
  valid_until: string;
  active: boolean;
}

interface Product {
  id: string;
  name: string;
}

export default function SellerPromotions() {
  const axios = useAxios();
  const navigate = useNavigate();
  const [promotions, setPromotions] = useState<Promotion[]>([]);
  const [products, setProducts] = useState<Product[]>([]);
  const [loading, setLoading] = useState(true);
  const [showDialog, setShowDialog] = useState(false);
  const [formData, setFormData] = useState({
    title: "",
    description: "",
    discount_percent: 10,
    product_ids: [] as string[],
    valid_from: "",
    valid_until: "",
  });

  useEffect(() => {
    loadData();
  }, []);

  const loadData = async () => {
    try {
      const [promosRes, productsRes] = await Promise.all([
        axios.get("/promotions"),
        axios.get("/products"),
      ]);
      setPromotions(promosRes.data);
      setProducts(productsRes.data);
    } catch (error) {
      toast.error("Failed to load data");
    } finally {
      setLoading(false);
    }
  };

  const openDialog = () => {
    const now = new Date();
    const tomorrow = new Date(now);
    tomorrow.setDate(tomorrow.getDate() + 1);
    const nextWeek = new Date(now);
    nextWeek.setDate(nextWeek.getDate() + 7);

    setFormData({
      title: "",
      description: "",
      discount_percent: 10,
      product_ids: [],
      valid_from: now.toISOString().split('T')[0],
      valid_until: nextWeek.toISOString().split('T')[0],
    });
    setShowDialog(true);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await axios.post("/promotions", {
        ...formData,
        valid_from: new Date(formData.valid_from).toISOString(),
        valid_until: new Date(formData.valid_until).toISOString(),
      });
      toast.success("Promotion created");
      setShowDialog(false);
      loadData();
    } catch (error: any) {
      toast.error(error.response?.data?.detail || "Failed to create promotion");
    }
  };

  const deletePromotion = async (id: string) => {
    if (!window.confirm("Are you sure you want to delete this promotion?")) return;

    try {
      await axios.delete(`/promotions/${id}`);
      toast.success("Promotion deleted");
      loadData();
    } catch (error) {
      toast.error("Failed to delete promotion");
    }
  };

  const toggleProduct = (productId: string) => {
    setFormData((prev) => {
      const ids = prev.product_ids.includes(productId)
        ? prev.product_ids.filter((id) => id !== productId)
        : [...prev.product_ids, productId];
      return { ...prev, product_ids: ids };
    });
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
          <div className="flex items-center justify-between">
            <Button variant="ghost" onClick={() => navigate("/seller")} data-testid="back-btn">
              <ArrowLeft className="w-4 h-4 mr-2" />
              Back to Dashboard
            </Button>
            <Button onClick={openDialog} data-testid="add-promotion-btn">
              <Plus className="w-4 h-4 mr-2" />
              Create Promotion
            </Button>
          </div>
        </div>
      </header>

      <main className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
        <h1 className="text-3xl font-bold text-gray-900 mb-8">Promotions & Discounts</h1>

        {promotions.length === 0 ? (
          <Card>
            <CardContent className="py-12 text-center">
              <Tag className="w-12 h-12 text-gray-400 mx-auto mb-4" />
              <p className="text-gray-600 mb-4">No promotions yet</p>
              <Button onClick={openDialog} data-testid="create-first-promotion">
                <Plus className="w-4 h-4 mr-2" />
                Create Your First Promotion
              </Button>
            </CardContent>
          </Card>
        ) : (
          <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-6">
            {promotions.map((promo) => (
              <Card key={promo.id} data-testid={`promotion-${promo.id}`}>
                <CardHeader>
                  <div className="flex items-start justify-between">
                    <div className="flex-1">
                      <CardTitle className="text-lg">{promo.title}</CardTitle>
                      <CardDescription>{promo.description}</CardDescription>
                    </div>
                    <Button
                      variant="ghost"
                      size="icon"
                      onClick={() => deletePromotion(promo.id)}
                      data-testid={`delete-${promo.id}`}
                    >
                      <Trash2 className="w-4 h-4 text-red-600" />
                    </Button>
                  </div>
                </CardHeader>
                <CardContent>
                  <div className="space-y-3">
                    <div className="flex items-center justify-center py-4 bg-indigo-50 rounded-lg">
                      <span className="text-4xl font-bold text-indigo-600">{promo.discount_percent}%</span>
                      <span className="text-sm text-indigo-600 ml-2">OFF</span>
                    </div>
                    <div className="text-sm">
                      <p className="text-gray-600">
                        <span className="font-medium">Valid:</span>{" "}
                        {new Date(promo.valid_from).toLocaleDateString()} -{" "}
                        {new Date(promo.valid_until).toLocaleDateString()}
                      </p>
                      <p className="text-gray-600 mt-1">
                        <span className="font-medium">Products:</span> {promo.product_ids.length}
                      </p>
                    </div>
                  </div>
                </CardContent>
              </Card>
            ))}
          </div>
        )}
      </main>

      {/* Promotion Form Dialog */}
      <Dialog open={showDialog} onOpenChange={setShowDialog}>
        <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>Create Promotion</DialogTitle>
          </DialogHeader>
          <form onSubmit={handleSubmit} className="space-y-4">
            <div>
              <Label htmlFor="title">Title</Label>
              <Input
                id="title"
                value={formData.title}
                onChange={(e) => setFormData({ ...formData, title: e.target.value })}
                required
                data-testid="promo-title-input"
              />
            </div>
            <div>
              <Label htmlFor="description">Description</Label>
              <Input
                id="description"
                value={formData.description}
                onChange={(e) => setFormData({ ...formData, description: e.target.value })}
                required
                data-testid="promo-description-input"
              />
            </div>
            <div>
              <Label htmlFor="discount">Discount Percentage</Label>
              <Input
                id="discount"
                type="number"
                min="1"
                max="100"
                value={formData.discount_percent}
                onChange={(e) => setFormData({ ...formData, discount_percent: parseInt(e.target.value) })}
                required
                data-testid="promo-discount-input"
              />
            </div>
            <div className="grid grid-cols-2 gap-4">
              <div>
                <Label htmlFor="valid_from">Valid From</Label>
                <Input
                  id="valid_from"
                  type="date"
                  value={formData.valid_from}
                  onChange={(e) => setFormData({ ...formData, valid_from: e.target.value })}
                  required
                  data-testid="promo-from-input"
                />
              </div>
              <div>
                <Label htmlFor="valid_until">Valid Until</Label>
                <Input
                  id="valid_until"
                  type="date"
                  value={formData.valid_until}
                  onChange={(e) => setFormData({ ...formData, valid_until: e.target.value })}
                  required
                  data-testid="promo-until-input"
                />
              </div>
            </div>
            <div>
              <Label>Select Products</Label>
              <div className="border border-gray-300 rounded-lg p-4 max-h-48 overflow-y-auto">
                {products.length === 0 ? (
                  <p className="text-gray-600 text-sm">No products available</p>
                ) : (
                  products.map((product) => (
                    <label key={product.id} className="flex items-center space-x-2 py-2 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={formData.product_ids.includes(product.id)}
                        onChange={() => toggleProduct(product.id)}
                        className="rounded"
                        data-testid={`product-checkbox-${product.id}`}
                      />
                      <span className="text-sm">{product.name}</span>
                    </label>
                  ))
                )}
              </div>
            </div>
            <div className="flex justify-end space-x-2">
              <Button type="button" variant="outline" onClick={() => setShowDialog(false)} data-testid="cancel-btn">
                Cancel
              </Button>
              <Button type="submit" disabled={formData.product_ids.length === 0} data-testid="save-promotion-btn">
                Create Promotion
              </Button>
            </div>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}
