from fastapi import FastAPI, APIRouter, HTTPException, Depends, WebSocket, WebSocketDisconnect, status
from fastapi.security import HTTPBearer, HTTPAuthorizationCredentials
from dotenv import load_dotenv
from starlette.middleware.cors import CORSMiddleware
from motor.motor_asyncio import AsyncIOMotorClient
import os
import logging
from pathlib import Path
from pydantic import BaseModel, Field, ConfigDict, EmailStr
from typing import List, Optional, Dict, Any
import uuid
from datetime import datetime, timezone, timedelta
from passlib.context import CryptContext
from jose import JWTError, jwt
import json

ROOT_DIR = Path(__file__).parent
load_dotenv(ROOT_DIR / '.env')

# MongoDB connection
mongo_url = os.environ['MONGO_URL']
client = AsyncIOMotorClient(mongo_url)
db = client[os.environ['DB_NAME']]

# Security
pwd_context = CryptContext(schemes=["bcrypt"], deprecated="auto")
SECRET_KEY = os.environ.get("SECRET_KEY", "syncora-secret-key-change-in-production")
ALGORITHM = "HS256"
ACCESS_TOKEN_EXPIRE_MINUTES = 60 * 24  # 24 hours

security = HTTPBearer()

# Create the main app
app = FastAPI()
api_router = APIRouter(prefix="/api")

# WebSocket connection manager
class ConnectionManager:
    def __init__(self):
        self.active_connections: Dict[str, WebSocket] = {}

    async def connect(self, user_id: str, websocket: WebSocket):
        await websocket.accept()
        self.active_connections[user_id] = websocket

    def disconnect(self, user_id: str):
        if user_id in self.active_connections:
            del self.active_connections[user_id]

    async def send_personal_message(self, user_id: str, message: dict):
        if user_id in self.active_connections:
            try:
                await self.active_connections[user_id].send_json(message)
            except:
                pass

    async def broadcast(self, message: dict, role: Optional[str] = None):
        for user_id, connection in list(self.active_connections.items()):
            try:
                await connection.send_json(message)
            except:
                pass

manager = ConnectionManager()

# Models
class UserBase(BaseModel):
    email: EmailStr
    role: str  # admin, seller, customer
    full_name: str
    company_id: Optional[str] = None
    store_id: Optional[str] = None

class UserCreate(UserBase):
    password: str

class User(UserBase):
    id: str
    created_at: str

class UserLogin(BaseModel):
    email: EmailStr
    password: str

class Token(BaseModel):
    access_token: str
    token_type: str
    user: User

class Company(BaseModel):
    id: str = Field(default_factory=lambda: str(uuid.uuid4()))
    name: str
    description: Optional[str] = None
    admin_id: str
    created_at: str = Field(default_factory=lambda: datetime.now(timezone.utc).isoformat())

class CompanyCreate(BaseModel):
    name: str
    description: Optional[str] = None

class Store(BaseModel):
    id: str = Field(default_factory=lambda: str(uuid.uuid4()))
    company_id: str
    name: str
    address: str
    city: str
    lat: float = 0.0
    lng: float = 0.0
    phone: str
    created_at: str = Field(default_factory=lambda: datetime.now(timezone.utc).isoformat())

class StoreCreate(BaseModel):
    company_id: str
    name: str
    address: str
    city: str
    phone: str

class Product(BaseModel):
    id: str = Field(default_factory=lambda: str(uuid.uuid4()))
    store_id: str
    name: str
    description: str
    price: float
    stock: int
    image_url: Optional[str] = None
    category: str
    created_at: str = Field(default_factory=lambda: datetime.now(timezone.utc).isoformat())

class ProductCreate(BaseModel):
    name: str
    description: str
    price: float
    stock: int
    image_url: Optional[str] = None
    category: str

class ProductUpdate(BaseModel):
    name: Optional[str] = None
    description: Optional[str] = None
    price: Optional[float] = None
    stock: Optional[int] = None
    image_url: Optional[str] = None
    category: Optional[str] = None

class OrderItem(BaseModel):
    product_id: str
    product_name: str
    quantity: int
    price: float

class Order(BaseModel):
    id: str = Field(default_factory=lambda: str(uuid.uuid4()))
    customer_id: str
    customer_name: str
    customer_email: str
    store_id: str
    store_name: str
    items: List[OrderItem]
    total: float
    status: str  # pending, approved, ready, completed, cancelled
    pickup_time: str
    created_at: str = Field(default_factory=lambda: datetime.now(timezone.utc).isoformat())

class OrderCreate(BaseModel):
    store_id: str
    items: List[OrderItem]

class OrderStatusUpdate(BaseModel):
    status: str

class Promotion(BaseModel):
    id: str = Field(default_factory=lambda: str(uuid.uuid4()))
    store_id: str
    title: str
    description: str
    discount_percent: float
    product_ids: List[str]
    valid_from: str
    valid_until: str
    active: bool = True
    created_at: str = Field(default_factory=lambda: datetime.now(timezone.utc).isoformat())

class PromotionCreate(BaseModel):
    title: str
    description: str
    discount_percent: float
    product_ids: List[str]
    valid_from: str
    valid_until: str

class POSInventoryUpdate(BaseModel):
    store_id: str
    product_id: str
    new_stock: int

# Auth functions
def hash_password(password: str) -> str:
    return pwd_context.hash(password)

def verify_password(plain_password: str, hashed_password: str) -> bool:
    return pwd_context.verify(plain_password, hashed_password)

def create_access_token(data: dict) -> str:
    to_encode = data.copy()
    expire = datetime.now(timezone.utc) + timedelta(minutes=ACCESS_TOKEN_EXPIRE_MINUTES)
    to_encode.update({"exp": expire})
    encoded_jwt = jwt.encode(to_encode, SECRET_KEY, algorithm=ALGORITHM)
    return encoded_jwt

async def get_current_user(credentials: HTTPAuthorizationCredentials = Depends(security)) -> User:
    try:
        token = credentials.credentials
        payload = jwt.decode(token, SECRET_KEY, algorithms=[ALGORITHM])
        user_id: str = payload.get("sub")
        if user_id is None:
            raise HTTPException(status_code=401, detail="Invalid authentication credentials")
    except JWTError:
        raise HTTPException(status_code=401, detail="Invalid authentication credentials")
    
    user = await db.users.find_one({"id": user_id}, {"_id": 0})
    if user is None:
        raise HTTPException(status_code=401, detail="User not found")
    
    return User(**user)

async def get_current_seller(current_user: User = Depends(get_current_user)) -> User:
    if current_user.role not in ["seller", "admin"]:
        raise HTTPException(status_code=403, detail="Not authorized")
    return current_user

async def get_current_admin(current_user: User = Depends(get_current_user)) -> User:
    if current_user.role != "admin":
        raise HTTPException(status_code=403, detail="Admin access required")
    return current_user

# Auth routes
@api_router.post("/auth/register", response_model=Token)
async def register(user_data: UserCreate):
    # Check if user exists
    existing_user = await db.users.find_one({"email": user_data.email})
    if existing_user:
        raise HTTPException(status_code=400, detail="Email already registered")
    
    # Create user
    user_id = str(uuid.uuid4())
    hashed_password = hash_password(user_data.password)
    
    user_doc = {
        "id": user_id,
        "email": user_data.email,
        "password_hash": hashed_password,
        "role": user_data.role,
        "full_name": user_data.full_name,
        "company_id": user_data.company_id,
        "store_id": user_data.store_id,
        "created_at": datetime.now(timezone.utc).isoformat()
    }
    
    await db.users.insert_one(user_doc)
    
    # Create token
    access_token = create_access_token(data={"sub": user_id})
    
    user = User(
        id=user_id,
        email=user_data.email,
        role=user_data.role,
        full_name=user_data.full_name,
        company_id=user_data.company_id,
        store_id=user_data.store_id,
        created_at=user_doc["created_at"]
    )
    
    return Token(access_token=access_token, token_type="bearer", user=user)

@api_router.post("/auth/login", response_model=Token)
async def login(credentials: UserLogin):
    user_doc = await db.users.find_one({"email": credentials.email})
    if not user_doc or not verify_password(credentials.password, user_doc["password_hash"]):
        raise HTTPException(status_code=401, detail="Incorrect email or password")
    
    access_token = create_access_token(data={"sub": user_doc["id"]})
    
    user = User(
        id=user_doc["id"],
        email=user_doc["email"],
        role=user_doc["role"],
        full_name=user_doc["full_name"],
        company_id=user_doc.get("company_id"),
        store_id=user_doc.get("store_id"),
        created_at=user_doc["created_at"]
    )
    
    return Token(access_token=access_token, token_type="bearer", user=user)

@api_router.get("/auth/me", response_model=User)
async def get_me(current_user: User = Depends(get_current_user)):
    return current_user

# Company routes (Admin only)
@api_router.post("/companies", response_model=Company)
async def create_company(company_data: CompanyCreate, current_user: User = Depends(get_current_admin)):
    company = Company(
        name=company_data.name,
        description=company_data.description,
        admin_id=current_user.id
    )
    await db.companies.insert_one(company.model_dump())
    return company

@api_router.get("/companies", response_model=List[Company])
async def list_companies(current_user: User = Depends(get_current_admin)):
    companies = await db.companies.find({}, {"_id": 0}).to_list(1000)
    return companies

@api_router.delete("/companies/{company_id}")
async def delete_company(company_id: str, current_user: User = Depends(get_current_admin)):
    result = await db.companies.delete_one({"id": company_id})
    if result.deleted_count == 0:
        raise HTTPException(status_code=404, detail="Company not found")
    return {"message": "Company deleted"}

# Store routes
@api_router.post("/stores", response_model=Store)
async def create_store(store_data: StoreCreate, current_user: User = Depends(get_current_admin)):
    store = Store(**store_data.model_dump())
    await db.stores.insert_one(store.model_dump())
    
    # Broadcast to admins
    await manager.broadcast({"type": "store_created", "data": store.model_dump()}, role="admin")
    
    return store

@api_router.get("/stores", response_model=List[Store])
async def list_stores():
    stores = await db.stores.find({}, {"_id": 0}).to_list(1000)
    return stores

@api_router.get("/stores/{store_id}", response_model=Store)
async def get_store(store_id: str):
    store = await db.stores.find_one({"id": store_id}, {"_id": 0})
    if not store:
        raise HTTPException(status_code=404, detail="Store not found")
    return store

@api_router.delete("/stores/{store_id}")
async def delete_store(store_id: str, current_user: User = Depends(get_current_admin)):
    result = await db.stores.delete_one({"id": store_id})
    if result.deleted_count == 0:
        raise HTTPException(status_code=404, detail="Store not found")
    return {"message": "Store deleted"}

# Product routes
@api_router.post("/products", response_model=Product)
async def create_product(product_data: ProductCreate, current_user: User = Depends(get_current_seller)):
    if not current_user.store_id:
        raise HTTPException(status_code=400, detail="Seller must be assigned to a store")
    
    product = Product(store_id=current_user.store_id, **product_data.model_dump())
    await db.products.insert_one(product.model_dump())
    
    # Broadcast inventory update
    await manager.broadcast({"type": "inventory_updated", "data": product.model_dump()})
    
    return product

@api_router.get("/products", response_model=List[Product])
async def list_products(store_id: Optional[str] = None):
    query = {"store_id": store_id} if store_id else {}
    products = await db.products.find(query, {"_id": 0}).to_list(1000)
    return products

@api_router.get("/products/{product_id}", response_model=Product)
async def get_product(product_id: str):
    product = await db.products.find_one({"id": product_id}, {"_id": 0})
    if not product:
        raise HTTPException(status_code=404, detail="Product not found")
    return product

@api_router.put("/products/{product_id}", response_model=Product)
async def update_product(product_id: str, product_data: ProductUpdate, current_user: User = Depends(get_current_seller)):
    product = await db.products.find_one({"id": product_id}, {"_id": 0})
    if not product:
        raise HTTPException(status_code=404, detail="Product not found")
    
    if product["store_id"] != current_user.store_id and current_user.role != "admin":
        raise HTTPException(status_code=403, detail="Not authorized")
    
    update_data = {k: v for k, v in product_data.model_dump().items() if v is not None}
    await db.products.update_one({"id": product_id}, {"$set": update_data})
    
    updated_product = await db.products.find_one({"id": product_id}, {"_id": 0})
    
    # Broadcast inventory update
    await manager.broadcast({"type": "inventory_updated", "data": updated_product})
    
    return updated_product

@api_router.delete("/products/{product_id}")
async def delete_product(product_id: str, current_user: User = Depends(get_current_seller)):
    product = await db.products.find_one({"id": product_id})
    if not product:
        raise HTTPException(status_code=404, detail="Product not found")
    
    if product["store_id"] != current_user.store_id and current_user.role != "admin":
        raise HTTPException(status_code=403, detail="Not authorized")
    
    await db.products.delete_one({"id": product_id})
    return {"message": "Product deleted"}

# Order routes
@api_router.post("/orders", response_model=Order)
async def create_order(order_data: OrderCreate, current_user: User = Depends(get_current_user)):
    if current_user.role != "customer":
        raise HTTPException(status_code=403, detail="Only customers can create orders")
    
    # Get store info
    store = await db.stores.find_one({"id": order_data.store_id}, {"_id": 0})
    if not store:
        raise HTTPException(status_code=404, detail="Store not found")
    
    # Calculate pickup time (15 minutes from now)
    pickup_time = (datetime.now(timezone.utc) + timedelta(minutes=15)).isoformat()
    
    # Calculate total
    total = sum(item.price * item.quantity for item in order_data.items)
    
    order = Order(
        customer_id=current_user.id,
        customer_name=current_user.full_name,
        customer_email=current_user.email,
        store_id=order_data.store_id,
        store_name=store["name"],
        items=order_data.items,
        total=total,
        status="pending",
        pickup_time=pickup_time
    )
    
    await db.orders.insert_one(order.model_dump())
    
    # Update product stock
    for item in order_data.items:
        await db.products.update_one(
            {"id": item.product_id},
            {"$inc": {"stock": -item.quantity}}
        )
    
    # Notify seller
    await manager.broadcast({"type": "new_order", "data": order.model_dump()})
    
    return order

@api_router.get("/orders", response_model=List[Order])
async def list_orders(current_user: User = Depends(get_current_user)):
    if current_user.role == "customer":
        query = {"customer_id": current_user.id}
    elif current_user.role == "seller":
        query = {"store_id": current_user.store_id}
    else:  # admin
        query = {}
    
    orders = await db.orders.find(query, {"_id": 0}).sort("created_at", -1).to_list(1000)
    return orders

@api_router.get("/orders/{order_id}", response_model=Order)
async def get_order(order_id: str, current_user: User = Depends(get_current_user)):
    order = await db.orders.find_one({"id": order_id}, {"_id": 0})
    if not order:
        raise HTTPException(status_code=404, detail="Order not found")
    
    # Check authorization
    if current_user.role == "customer" and order["customer_id"] != current_user.id:
        raise HTTPException(status_code=403, detail="Not authorized")
    elif current_user.role == "seller" and order["store_id"] != current_user.store_id:
        raise HTTPException(status_code=403, detail="Not authorized")
    
    return order

@api_router.put("/orders/{order_id}/status", response_model=Order)
async def update_order_status(order_id: str, status_data: OrderStatusUpdate, current_user: User = Depends(get_current_seller)):
    order = await db.orders.find_one({"id": order_id}, {"_id": 0})
    if not order:
        raise HTTPException(status_code=404, detail="Order not found")
    
    if current_user.role == "seller" and order["store_id"] != current_user.store_id:
        raise HTTPException(status_code=403, detail="Not authorized")
    
    await db.orders.update_one({"id": order_id}, {"$set": {"status": status_data.status}})
    updated_order = await db.orders.find_one({"id": order_id}, {"_id": 0})
    
    # Notify customer
    await manager.send_personal_message(order["customer_id"], {
        "type": "order_status_updated",
        "data": updated_order
    })
    
    return updated_order

# Promotion routes
@api_router.post("/promotions", response_model=Promotion)
async def create_promotion(promo_data: PromotionCreate, current_user: User = Depends(get_current_seller)):
    if not current_user.store_id:
        raise HTTPException(status_code=400, detail="Seller must be assigned to a store")
    
    promotion = Promotion(store_id=current_user.store_id, **promo_data.model_dump())
    await db.promotions.insert_one(promotion.model_dump())
    return promotion

@api_router.get("/promotions", response_model=List[Promotion])
async def list_promotions(store_id: Optional[str] = None):
    query = {"store_id": store_id, "active": True} if store_id else {"active": True}
    promotions = await db.promotions.find(query, {"_id": 0}).to_list(1000)
    return promotions

@api_router.delete("/promotions/{promotion_id}")
async def delete_promotion(promotion_id: str, current_user: User = Depends(get_current_seller)):
    promotion = await db.promotions.find_one({"id": promotion_id})
    if not promotion:
        raise HTTPException(status_code=404, detail="Promotion not found")
    
    if promotion["store_id"] != current_user.store_id and current_user.role != "admin":
        raise HTTPException(status_code=403, detail="Not authorized")
    
    await db.promotions.delete_one({"id": promotion_id})
    return {"message": "Promotion deleted"}

# Analytics routes
@api_router.get("/analytics/seller")
async def get_seller_analytics(current_user: User = Depends(get_current_seller)):
    if not current_user.store_id:
        raise HTTPException(status_code=400, detail="Seller must be assigned to a store")
    
    # Get orders for this store
    orders = await db.orders.find({"store_id": current_user.store_id}, {"_id": 0}).to_list(1000)
    
    # Calculate metrics
    total_orders = len(orders)
    total_revenue = sum(order["total"] for order in orders)
    
    # Get product stats
    products = await db.products.find({"store_id": current_user.store_id}, {"_id": 0}).to_list(1000)
    total_products = len(products)
    low_stock_products = [p for p in products if p["stock"] < 10]
    
    # Best sellers
    product_sales = {}
    for order in orders:
        for item in order["items"]:
            pid = item["product_id"]
            if pid not in product_sales:
                product_sales[pid] = {"name": item["product_name"], "quantity": 0, "revenue": 0}
            product_sales[pid]["quantity"] += item["quantity"]
            product_sales[pid]["revenue"] += item["price"] * item["quantity"]
    
    best_sellers = sorted(product_sales.values(), key=lambda x: x["quantity"], reverse=True)[:5]
    
    # Order status breakdown
    status_counts = {}
    for order in orders:
        status = order["status"]
        status_counts[status] = status_counts.get(status, 0) + 1
    
    return {
        "total_orders": total_orders,
        "total_revenue": total_revenue,
        "total_products": total_products,
        "low_stock_count": len(low_stock_products),
        "low_stock_products": low_stock_products,
        "best_sellers": best_sellers,
        "status_breakdown": status_counts
    }

# Mock POS endpoint
@api_router.post("/pos/inventory-update")
async def pos_inventory_update(update: POSInventoryUpdate):
    product = await db.products.find_one({"id": update.product_id, "store_id": update.store_id})
    if not product:
        raise HTTPException(status_code=404, detail="Product not found")
    
    await db.products.update_one(
        {"id": update.product_id},
        {"$set": {"stock": update.new_stock}}
    )
    
    updated_product = await db.products.find_one({"id": update.product_id}, {"_id": 0})
    
    # Broadcast inventory update
    await manager.broadcast({
        "type": "inventory_updated",
        "data": updated_product
    })
    
    return {"message": "Inventory updated", "product": updated_product}

# Mock nearest store endpoint
@api_router.get("/stores/nearest")
async def get_nearest_store(lat: float = 0.0, lng: float = 0.0):
    # Mock implementation - just return the first store
    stores = await db.stores.find({}, {"_id": 0}).to_list(10)
    if not stores:
        raise HTTPException(status_code=404, detail="No stores found")
    return stores[0]

# WebSocket endpoint
@app.websocket("/ws/{user_id}")
async def websocket_endpoint(websocket: WebSocket, user_id: str):
    await manager.connect(user_id, websocket)
    try:
        while True:
            data = await websocket.receive_text()
            # Echo back for now
            await manager.send_personal_message(user_id, {"type": "ping", "data": "pong"})
    except WebSocketDisconnect:
        manager.disconnect(user_id)

# Include router
app.include_router(api_router)

app.add_middleware(
    CORSMiddleware,
    allow_credentials=True,
    allow_origins=os.environ.get('CORS_ORIGINS', '*').split(','),
    allow_methods=["*"],
    allow_headers=["*"],
)

logging.basicConfig(
    level=logging.INFO,
    format='%(asctime)s - %(name)s - %(levelname)s - %(message)s'
)
logger = logging.getLogger(__name__)

@app.on_event("shutdown")
async def shutdown_db_client():
    client.close()
