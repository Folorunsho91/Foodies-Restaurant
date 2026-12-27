require("dotenv").config();

require("dotenv").config();

const dns = require("node:dns");
dns.setServers(["8.8.8.8", "8.8.4.4"]);

const express = require("express");
const multer = require("multer");
const mongoose = require("mongoose");
const path = require("path");
const fs = require("fs");

const session = require("express-session");
const MongoStore = require("connect-mongo").default;
const bcrypt = require("bcryptjs");
const { rateLimit } = require("express-rate-limit");
const nodemailer = require("nodemailer");
const crypto = require("crypto");

const app = express();
app.set("trust proxy", 1);
const emailTransporter = nodemailer.createTransport({
    host: "smtp.gmail.com",
    port: 465,
    secure: true,
    auth: {
        user: process.env.EMAIL_USER.trim(),
        pass: process.env.EMAIL_PASS.replace(/\s/g, ""),
    },
});
const port = Number(process.env.PORT) || 3000;


// MULTER CONFIGURATION FOR MEAL IMAGE UPLOADS

const mealImageStorage = multer.diskStorage({
    destination: (req, file, cb) => {
        cb(null, path.join(__dirname, "Assets", "meals"));
    },

    filename: (req, file, cb) => {
        const extension = path.extname(file.originalname).toLowerCase();

        const uniqueName =
            `meal-${Date.now()}-${crypto.randomBytes(6).toString("hex")}${extension}`;

        cb(null, uniqueName);
    }
});

const uploadMealImage = multer({
    storage: mealImageStorage,

    limits: {
        fileSize: 5 * 1024 * 1024
    },

    fileFilter: (req, file, cb) => {
        const allowedTypes = [
            "image/jpeg",
            "image/png",
            "image/webp"
        ];

        if (allowedTypes.includes(file.mimetype)) {
            cb(null, true);
        } else {
            cb(new Error("Only JPG, PNG, and WebP images are allowed."));
        }
    }
});

// CUSTOMER PROFILE PICTURE UPLOAD

const profilePictureDirectory = path.join(
    __dirname,
    "Assets",
    "profile-pictures"
);

if (!fs.existsSync(profilePictureDirectory)) {
    fs.mkdirSync(profilePictureDirectory, { recursive: true });
}


const profilePictureStorage = multer.diskStorage({
    destination: (req, file, cb) => {
        fs.mkdir(profilePictureDirectory, { recursive: true }, (err) => {
            if (err) return cb(err);
            cb(null, profilePictureDirectory);
        });
    },

    filename: (req, file, cb) => {
        const extension = path.extname(file.originalname).toLowerCase();

        const uniqueName =
            `profile-${Date.now()}-${crypto.randomBytes(6).toString("hex")}${extension}`;

        cb(null, uniqueName);
    }
});

const uploadProfilePicture = multer({
    storage: profilePictureStorage,

    limits: {
        fileSize: 2 * 1024 * 1024
    },

    fileFilter: (req, file, cb) => {
        const allowedTypes = [
            "image/jpeg",
            "image/png",
            "image/webp"
        ];

        if (allowedTypes.includes(file.mimetype)) {
            cb(null, true);
        } else {
            cb(new Error("Only JPG, PNG, and WebP profile pictures are allowed."));
        }
    }
});

const allowedReferralSources = [
  "social-media",
  "friend",
  "search-engine",
  "news-article",
  "other",
];

const signupSchema = new mongoose.Schema(
  {
    fullName: {
      type: String,
      required: true,
      trim: true,
      maxlength: 100,
    },
    email: {
      type: String,
      required: true,
      trim: true,
      lowercase: true,
      maxlength: 254,
      unique: true,
    },
    password: {
    type: String,
    required: true,
    minlength: 8,
},
sessionVersion: {
    type: Number,
    default: 0,
},
profilePicture: {
    type: String,
    default: ""
},
    referralSource: {
      type: String,
      required: true,
      enum: allowedReferralSources,
    },
  },
  { timestamps: true }
);

const Signup = mongoose.model("Signup", signupSchema);
// FOOD ORDER MODEL
const orderSchema = new mongoose.Schema(
    {
        userId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: "Signup",
    required: false,
    index: true
},

branchId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: "Branch",
    required: false,
    index: true
},

customerName: {
    type: String,
    required: true,
    trim: true,
    maxlength: 100
},

customerPhone: {
    type: String,
    required: true,
    trim: true,
    maxlength: 30
},

customerEmail: {
    type: String,
    required: true,
    trim: true,
    lowercase: true,
    maxlength: 254
},

        items: [
            {
                mealId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: "Meal",
    required: true
},

                foodName: {
                    type: String,
                    required: true,
                    trim: true
                },
                quantity: {
                    type: Number,
                    required: true,
                    min: 1
                },
                price: {
                    type: Number,
                    required: true,
                    min: 0
                }
            }
        ],

        totalAmount: {
            type: Number,
            required: true,
            min: 0
        },

        status: {
            type: String,
            enum: [
                "Pending",
                "Confirmed",
                "Preparing",
                "Delivered",
                "Cancelled"
            ],
            default: "Pending"
        },

        stockDeducted: {
    type: Boolean,
    default: false
},
        deliveryAddress: {
            type: String,
            trim: true
        }
    },
    { timestamps: true }
);

const Order = mongoose.model("Order", orderSchema);

// FOOD MEAL MODEL
const mealSchema = new mongoose.Schema(
    {
        name: {
            type: String,
            required: true,
            trim: true,
            unique: true
        },

        description: {
            type: String,
            required: true,
            trim: true
        },

        image: {
            type: String,
            required: true
        },

        category: {
            type: String,
            required: true,
            trim: true
        },

        tags: [{
            type: String,
            trim: true
        }],

        priceNGN: {
            type: Number,
            required: true,
            min: 0
        },

        priceUSD: {
            type: Number,
            required: true,
            min: 0
        },

        isAvailable: {
            type: Boolean,
            default: true
        }
    },
    { timestamps: true }
);

const Meal = mongoose.model("Meal", mealSchema);

// FOODIES BRANCH MODEL
const branchSchema = new mongoose.Schema(
    {
        branchName: {
            type: String,
            required: true,
            trim: true,
            maxlength: 100
        },

        branchCode: {
            type: String,
            required: true,
            trim: true,
            uppercase: true,
            unique: true
        },

        state: {
            type: String,
            required: true,
            trim: true
        },

        city: {
            type: String,
            required: true,
            trim: true
        },

       address: {
    type: String,
    trim: true,
    maxlength: 500,
    default: ""
},
        phone: {
            type: String,
            trim: true,
            maxlength: 30,
            default: ""
        },

       isActive: {
    type: Boolean,
    default: false
},

        isDefault: {
            type: Boolean,
            default: false
        }
    },
    { timestamps: true }
);

const Branch = mongoose.model("Branch", branchSchema);


// FOODIES BRANCH INVENTORY MODEL
const branchInventorySchema = new mongoose.Schema(
    {
        branchId: {
            type: mongoose.Schema.Types.ObjectId,
            ref: "Branch",
            required: true
        },

        mealId: {
            type: mongoose.Schema.Types.ObjectId,
            ref: "Meal",
            required: true
        },

        stockQuantity: {
            type: Number,
            required: true,
            default: 0,
            min: 0,
            validate: {
                validator: Number.isInteger,
                message: "Stock quantity must be a whole number."
            }
        },

        lowStockThreshold: {
            type: Number,
            default: 5,
            min: 0
        },

        isAvailable: {
            type: Boolean,
            default: true
        }
    },
    { timestamps: true }
);

// Prevent duplicate inventory records for the same meal and branch
branchInventorySchema.index(
    { branchId: 1, mealId: 1 },
    { unique: true }
);

const BranchInventory = mongoose.model(
    "BranchInventory",
    branchInventorySchema
);

// ======================================
// FOODIES RESTOCK MANAGEMENT MODEL
// ======================================

const restockSchema = new mongoose.Schema(
    {
        branchId: {
            type: mongoose.Schema.Types.ObjectId,
            ref: "Branch",
            required: true
        },

        mealId: {
            type: mongoose.Schema.Types.ObjectId,
            ref: "Meal",
            required: true
        },

        quantityReceived: {
    type: Number,
    required: true,
    min: 1,
    validate: {
        validator: Number.isInteger,
        message: "Batch quantity must be a whole number."
    }
},

        stockBefore: {
            type: Number,
            required: true,
            min: 0
        },

        stockAfter: {
            type: Number,
            required: true,
            min: 0
        },

        supplier: {
            type: String,
            required: true,
            trim: true,
            maxlength: 150
        },

        deliveryDate: {
            type: Date,
            required: true,
            default: Date.now
        },

        notes: {
            type: String,
            trim: true,
            maxlength: 500,
            default: ""
        }
    },
    { timestamps: true }
);

const Restock = mongoose.model("Restock", restockSchema);


// ======================================
// FOODIES STOCK TRANSFER MODEL
// ======================================

const stockTransferSchema = new mongoose.Schema(
    {
        fromBranchId: {
            type: mongoose.Schema.Types.ObjectId,
            ref: "Branch",
            required: true
        },

        toBranchId: {
            type: mongoose.Schema.Types.ObjectId,
            ref: "Branch",
            required: true
        },

        mealId: {
            type: mongoose.Schema.Types.ObjectId,
            ref: "Meal",
            required: true
        },

        quantityTransferred: {
            type: Number,
            required: true,
            min: 1,
            validate: {
                validator: Number.isInteger,
                message: "Transfer quantity must be a whole number."
            }
        },

        stockBeforeTransfer: {
            type: Number,
            required: true,
            min: 0
        },

        stockAfterTransfer: {
            type: Number,
            required: true,
            min: 0
        },

        status: {
            type: String,
            enum: ["completed", "cancelled"],
            default: "completed"
        },

        notes: {
            type: String,
            trim: true,
            maxlength: 500,
            default: ""
        }
    },
    { timestamps: true }
);

const StockTransfer = mongoose.model(
    "StockTransfer",
    stockTransferSchema
);



// ======================================
// FOODIES STOCK ADJUSTMENT MODEL
// ======================================


const stockAdjustmentSchema = new mongoose.Schema(
    {
        branchId: {
            type: mongoose.Schema.Types.ObjectId,
            ref: "Branch",
            required: true
        },

        mealId: {
            type: mongoose.Schema.Types.ObjectId,
            ref: "Meal",
            required: true
        },

        adjustmentType: {
            type: String,
            enum: ["increase", "decrease"],
            required: true
        },

        quantityAdjusted: {
            type: Number,
            required: true,
            min: 1,
            validate: {
                validator: Number.isInteger,
                message: "Adjustment quantity must be a whole number."
            }
        },

        stockBefore: {
            type: Number,
            required: true,
            min: 0
        },

        stockAfter: {
            type: Number,
            required: true,
            min: 0
        },

        reason: {
            type: String,
            trim: true,
            maxlength: 500
        }
    },
    { timestamps: true }
);

const StockAdjustment = mongoose.model(
    "StockAdjustment",
    stockAdjustmentSchema
);
// ======================================
// FOODIES STOCK CONSUMPTION MODEL
// ======================================

const stockConsumptionSchema = new mongoose.Schema(
    {
        orderId: {
            type: mongoose.Schema.Types.ObjectId,
            ref: "Order",
            required: true
        },

        branchId: {
            type: mongoose.Schema.Types.ObjectId,
            ref: "Branch",
            required: true
        },

        mealId: {
            type: mongoose.Schema.Types.ObjectId,
            ref: "Meal",
            required: true
        },

        quantityConsumed: {
            type: Number,
            required: true,
            min: 1,
            validate: {
                validator: Number.isInteger,
                message: "Consumed quantity must be a whole number."
            }
        },

        stockBefore: {
            type: Number,
            required: true,
            min: 0
        },

        stockAfter: {
            type: Number,
            required: true,
            min: 0
        },
reason: {
    type: String,
    default: "Customer order",
    trim: true,
    maxlength: 500
},

quantityRestored: {
    type: Number,
    default: 0,
    min: 0
},

stockRestoredBefore: {
    type: Number,
    min: 0
},

stockRestoredAfter: {
    type: Number,
    min: 0
},

restoredAt: {
    type: Date
},

restorationReason: {
    type: String,
    trim: true,
    maxlength: 500
}
    },
    { timestamps: true }
);



const StockConsumption = mongoose.model(
    "StockConsumption",
    stockConsumptionSchema
);

// INVENTORY BATCH MODEL
const inventoryBatchSchema = new mongoose.Schema(
    {
        branchId: {
            type: mongoose.Schema.Types.ObjectId,
            ref: "Branch",
            required: true
        },
        mealId: {
            type: mongoose.Schema.Types.ObjectId,
            ref: "Meal",
            required: true
        },
        batchNumber: {
            type: String,
            trim: true,
            default: ""
        },
        quantityReceived: {
            type: Number,
            required: true,
            min: 1
        },
     remainingQuantity: {
    type: Number,
    required: true,
    min: 0,
    validate: {
        validator: Number.isInteger,
        message: "Remaining stock must be a whole number."
    }
},
        receivedDate: {
            type: Date,
            required: true,
            default: Date.now
        },
        expiryDate: {
            type: Date,
            required: true
        },
        supplier: {
            type: String,
            trim: true,
            maxlength: 150,
            default: ""
        },
        notes: {
            type: String,
            trim: true,
            maxlength: 500,
            default: ""
        },
        status: {
            type: String,
            enum: ["active", "expired", "depleted"],
            default: "active"
        }
    },
    { timestamps: true }
);

const InventoryBatch = mongoose.model(
    "InventoryBatch",
    inventoryBatchSchema
);

// INITIAL FOODIES MEALS
const initialMeals = [
    {
        name: "Japanese Gyozas",
        description: "Delicious Japanese-style dumplings.",
        image: "./Assets/meals/meal-1.jpg",
        category: "Asian",
        priceNGN: 0,
        priceUSD: 0,
        isAvailable: false
    },
    {
        name: "Avocado Salad",
        description: "Fresh and healthy avocado salad.",
        image: "./Assets/meals/meal-2.jpg",
        category: "Healthy",
        priceNGN: 0,
        priceUSD: 0,
        isAvailable: false
    },
    {
        name: "Jollof Rice and Grilled Chicken",
        description: "Nigerian jollof rice served with grilled chicken.",
        image: "./Assets/meals/meal-3.png",
        category: "Nigerian",
        priceNGN: 0,
        priceUSD: 0,
        isAvailable: false
    },
    {
        name: "Nigerian Fried Rice",
        description: "Nigerian fried rice prepared with vegetables.",
        image: "./Assets/meals/meal-4.png",
        category: "Nigerian",
        priceNGN: 0,
        priceUSD: 0,
        isAvailable: false
    },
    {
        name: "Coconut Rice and Grilled Fish",
        description: "Flavourful coconut rice served with grilled fish.",
        image: "./Assets/meals/meal-5.png",
        category: "Nigerian",
        priceNGN: 0,
        priceUSD: 0,
        isAvailable: false
    },
    {
        name: "Spaghetti Bolognese",
        description: "Spaghetti served with rich Bolognese sauce.",
        image: "./Assets/meals/meal-6.png",
        category: "Italian",
        priceNGN: 0,
        priceUSD: 0,
        isAvailable: false
    },
    {
        name: "Grilled Chicken and Plantain",
        description: "Grilled chicken served with ripe fried plantain.",
        image: "./Assets/meals/meal-7.png",
        category: "Nigerian",
        priceNGN: 0,
        priceUSD: 0,
        isAvailable: false
    },
    {
        name: "Yam and Egg Sauce",
        description: "Boiled yam served with tasty egg sauce.",
        image: "./Assets/meals/meal-8.png",
        category: "Nigerian",
        priceNGN: 0,
        priceUSD: 0,
        isAvailable: false
    },
    {
        name: "Beef Burger and Fries",
        description: "Juicy beef burger served with crispy fries.",
        image: "./Assets/meals/meal-9.png",
        category: "Fast Food",
        priceNGN: 0,
        priceUSD: 0,
        isAvailable: false
    },
    {
        name: "Fresh Fruit Bowl",
        description: "A refreshing bowl of freshly cut fruits.",
        image: "./Assets/meals/meal-10.png",
        category: "Healthy",
        priceNGN: 0,
        priceUSD: 0,
        isAvailable: false
    }
];

// GET ALL AVAILABLE MEALS
app.get("/api/meals", async (req, res) => {
    try {
        const meals = await Meal.find({ isAvailable: true })
            .select("-__v")
            .sort({ name: 1 });

        res.json({
            success: true,
            meals
        });

    } catch (error) {
        console.error("Error fetching meals:", error);

        res.status(500).json({
            success: false,
            message: "Unable to load meals."
        });
    }
});

// SAVE INITIAL MEALS TO MONGODB
async function seedInitialMeals() {
    try {
        for (const meal of initialMeals) {
            await Meal.updateOne(
                { name: meal.name },
                { $setOnInsert: meal },
                { upsert: true }
            );
        }

        console.log("Initial Foodies meals are ready.");
    } catch (error) {
        console.error("Error saving initial meals:", error);
    }
}

// SEED INITIAL FOODIES BRANCH
async function seedInitialBranch() {
    try {
        const existingBranch = await Branch.findOne({
            branchCode: "IKJ001"
        });

        if (existingBranch) {
            console.log("Foodies Ikeja branch already exists.");
            return;
        }

        await Branch.create({
            branchName: "Foodies Ikeja",
            branchCode: "IKJ001",
            state: "Lagos",
            city: "Ikeja",
            address: "",
           isActive: false,
           isDefault: false
        });

        console.log("Foodies Ikeja branch created successfully.");
    } catch (error) {
        console.error("Branch seeding error:", error.message);
    }
}

// PASSWORD RESET MODEL
const passwordResetSchema = new mongoose.Schema(
    {
        userId: {
            type: mongoose.Schema.Types.ObjectId,
            ref: "Signup",
            required: true,
        },
        tokenHash: {
            type: String,
            required: true,
            unique: true,
        },
        expiresAt: {
            type: Date,
            required: true,
            expires: 0,
        },
    },
    { timestamps: true }
);

const PasswordReset = mongoose.model("PasswordReset", passwordResetSchema);

const activitySchema = new mongoose.Schema(
    {
        action: {
            type: String,
            required: true
        },
        description: {
            type: String,
            required: true
        },
        userName: {
            type: String,
            default: ""
        },
        userEmail: {
            type: String,
            default: ""
        }
    },
    { timestamps: true }
);

const Activity = mongoose.model("Activity", activitySchema);

const notificationSchema = new mongoose.Schema(
    {
        userId: {
            type: mongoose.Schema.Types.ObjectId,
            ref: "Signup",
            required: true,
            index: true
        },
        title: {
            type: String,
            required: true,
            trim: true
        },
        message: {
            type: String,
            required: true,
            trim: true
        },
        isRead: {
            type: Boolean,
            default: false
        }
    },
    { timestamps: true }
);

const Notification = mongoose.model("Notification", notificationSchema);

app.disable("x-powered-by");

app.use(express.json());
app.use(express.urlencoded({ extended: false }));

// CUSTOMER SESSION
const customerSession = session({
    name: "foodies.sid",
    secret: process.env.SESSION_SECRET,
    resave: false,
    saveUninitialized: false,
    store: MongoStore.create({
        mongoUrl: process.env.MONGODB_URI,
        collectionName: "sessions",
    }),
    cookie: {
        httpOnly: true,
        path: "/",
        secure: process.env.NODE_ENV === "production",
        sameSite: "strict",
        maxAge: 8 * 60 * 60 * 1000,
    },
});

// ADMIN SESSION
const adminSession = session({
    name: "foodies.admin.sid",
    secret: process.env.SESSION_SECRET,
    resave: false,
    saveUninitialized: false,
    store: MongoStore.create({
        mongoUrl: process.env.MONGODB_URI,
        collectionName: "sessions",
    }),
    cookie: {
        httpOnly: true,
        path: "/",
        secure: process.env.NODE_ENV === "production",
        sameSite: "strict",
        maxAge: 8 * 60 * 60 * 1000,
    },
});

// Select the correct session for each request
app.use((req, res, next) => {
    const isAdminRequest =
        req.path === "/admin" ||
        req.path.startsWith("/admin/") ||
        req.path === "/api/admin" ||
        req.path.startsWith("/api/admin/") ||
        (req.path === "/api/dashboard/stats" && req.method === "GET") ||
        (req.path === "/api/signups" && req.method === "GET") ||
        (req.path === "/api/signups/export" && req.method === "GET") ||
        (req.path.startsWith("/api/signups/") && req.method === "DELETE");

    if (isAdminRequest) {
        return adminSession(req, res, next);
    }

    return customerSession(req, res, next);
});

// Validate session secret

if (!process.env.SESSION_SECRET || process.env.SESSION_SECRET.length < 32) {
    throw new Error("SESSION_SECRET must be at least 32 characters long.");
}

// CREATE CUSTOMER FOOD ORDER
app.post("/api/orders", requireUser, async (req, res) => {
    try {
      const {
    customerName,
    customerPhone,
    customerEmail,
    deliveryAddress,
    branchId,
    items
} = req.body;

        // Validate customer details
        if (
            typeof customerName !== "string" ||
            typeof customerPhone !== "string" ||
            typeof customerEmail !== "string" ||
            typeof deliveryAddress !== "string" ||
            !customerName.trim() ||
            !customerPhone.trim() ||
            !customerEmail.trim() ||
            !deliveryAddress.trim()
        ) {
            return res.status(400).json({
                success: false,
                message: "Please provide all customer details."
            });
        }

        if (
            customerName.trim().length > 100 ||
            customerPhone.trim().length > 30 ||
            customerEmail.trim().length > 254 ||
            deliveryAddress.trim().length > 1000 ||
            !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(customerEmail.trim())
        ) {
            return res.status(400).json({
                success: false,
                message: "Please provide valid customer information."
            });
        }

        // VALIDATE SELECTED FOODIES BRANCH
if (
    typeof branchId !== "string" ||
    !mongoose.Types.ObjectId.isValid(branchId)
) {
    return res.status(400).json({
        success: false,
        message: "Please select a valid Foodies branch."
    });
}

const selectedBranch = await Branch.findOne({
    _id: branchId,
    isActive: true
});

console.log("ORDER ROUTE REACHED: branch validation");


if (!selectedBranch) {
    return res.status(400).json({
        success: false,
        message: "The selected Foodies branch is unavailable."
    });
}

        // Validate cart items
        if (!Array.isArray(items) || items.length === 0 || items.length > 50) {
            return res.status(400).json({
                success: false,
                message: "Your cart is empty or invalid."
            });
        }

        const requestedItems = new Map();

        for (const item of items) {
            if (
                !item ||
                typeof item.mealId !== "string" ||
                !mongoose.Types.ObjectId.isValid(item.mealId) ||
                !Number.isInteger(item.quantity) ||
                item.quantity < 1 ||
                item.quantity > 99
            ) {
                return res.status(400).json({
                    success: false,
                    message: "One or more cart items are invalid."
                });
            }

            const id = item.mealId;

            requestedItems.set(
                id,
                (requestedItems.get(id) || 0) + item.quantity
            );
        }

        // Fetch available meals from MongoDB
        const mealIds = [...requestedItems.keys()];

        const meals = await Meal.find({
            _id: { $in: mealIds },
            isAvailable: true
        });

        if (meals.length !== mealIds.length) {
            return res.status(400).json({
                success: false,
                message: "One or more meals are unavailable."
            });
        }

        // Calculate prices using database values
      const orderItems = meals.map((meal) => ({
    mealId: meal._id,
    foodName: meal.name,
    quantity: requestedItems.get(meal._id.toString()),
    price: meal.priceNGN
}));

        const totalAmount = orderItems.reduce(
            (total, item) => total + item.price * item.quantity,
            0
        );
// USE THE CUSTOMER'S SELECTED FOODIES BRANCH
const orderBranch = selectedBranch;

     // Save order in MongoDB
const newOrder = await Order.create({
    userId: req.session?.userId || undefined,
    branchId: orderBranch._id,
    customerName: customerName.trim(),
    customerPhone: customerPhone.trim(),
    customerEmail: customerEmail.trim().toLowerCase(),
    deliveryAddress: deliveryAddress.trim(),
    items: orderItems,
    totalAmount
});

return res.status(201).json({
    success: true,
    message: "Your order has been placed successfully.",
    orderId: newOrder._id,
    totalAmount: newOrder.totalAmount
});

} catch (error) {
    console.error("Error creating food order:", error);

    return res.status(500).json({
        success: false,
        message: "Unable to place your order. Please try again."
    });
}
});

// Protect admin routes
function requireAdmin(req, res, next) {
  if (req.session && req.session.isAdmin) {
    return next();
  }

  return res.status(401).json({
    error: "Please log in as an administrator.",
  });
}

// Protect customer routes
function requireUser(req, res, next) {
 console.log("ORDER AUTH CHECK:", {
  method: req.method,
  url: req.originalUrl,
  userId: req.session?.userId,
  sessionID: req.sessionID
});

  if (req.session && req.session.userId) {
    return next();
  }

  return res.status(401).json({
    error: "Please log in to access your orders.",
  });
}

// ======================================
// ADMIN: CREATE STOCK ADJUSTMENT
// ======================================

app.post("/api/admin/stock-adjustments", requireAdmin, async (req, res) => {
    const {
        branchId,
        mealId,
        adjustmentType,
        quantityAdjusted,
        reason
    } = req.body;

    if (!mongoose.Types.ObjectId.isValid(branchId) ||
        !mongoose.Types.ObjectId.isValid(mealId)) {
        return res.status(400).json({
            success: false,
            message: "Invalid branch or meal selection."
        });
    }

    if (!["increase", "decrease"].includes(adjustmentType)) {
        return res.status(400).json({
            success: false,
            message: "Invalid adjustment type."
        });
    }

    if (!Number.isInteger(quantityAdjusted) || quantityAdjusted <= 0) {
        return res.status(400).json({
            success: false,
            message: "Enter a valid whole-number adjustment quantity."
        });
    }

    if (typeof reason !== "string" || !reason.trim()) {
        return res.status(400).json({
            success: false,
            message: "Please provide a reason for the adjustment."
        });
    }

    try {
        const inventory = await BranchInventory.findOne({
            branchId,
            mealId
        });

        if (!inventory) {
            return res.status(404).json({
                success: false,
                message: "This meal does not exist in the selected branch inventory."
            });
        }

        const stockBefore = inventory.stockQuantity;
        const stockAfter = adjustmentType === "increase"
            ? stockBefore + quantityAdjusted
            : stockBefore - quantityAdjusted;

        if (stockAfter < 0) {
            return res.status(400).json({
                success: false,
                message: "Insufficient stock for this adjustment."
            });
        }

        inventory.stockQuantity = stockAfter;
        inventory.isAvailable = stockAfter > 0;

        await inventory.save();

        const adjustment = await StockAdjustment.create({
            branchId,
            mealId,
            adjustmentType,
            quantityAdjusted,
            stockBefore,
            stockAfter,
            reason: reason.trim()
        });

        res.json({
            success: true,
            message: "Stock adjustment completed successfully.",
            stockBefore,
            stockAfter,
            adjustment
        });

    } catch (error) {
        console.error("Stock adjustment error:", error);

        res.status(500).json({
            success: false,
            message: "Unable to complete stock adjustment."
        });
    }
});


// ======================================
// ADMIN: GET STOCK ADJUSTMENT HISTORY
// ======================================

app.get("/api/admin/stock-adjustments", requireAdmin, async (req, res) => {
    try {
        const adjustments = await StockAdjustment.find()
            .populate("branchId", "branchName city")
            .populate("mealId", "name category")
            .sort({ createdAt: -1 });

        res.json({
            success: true,
            totalAdjustments: adjustments.length,
            adjustments
        });

    } catch (error) {
        console.error("Error fetching stock adjustment history:", error);

        res.status(500).json({
            success: false,
            message: "Unable to load stock adjustment history."
        });
    }
});


 // ======================================
// ADMIN: GET COMPLETE STOCK MOVEMENT HISTORY
// ======================================

app.get("/api/admin/stock-movements", requireAdmin, async (req, res) => {
    try {
        const [restocks, transfers, adjustments] = await Promise.all([
            Restock.find()
                .populate("branchId", "branchName city")
                .populate("mealId", "name category")
                .lean(),

            StockTransfer.find()
                .populate("fromBranchId", "branchName city")
                .populate("toBranchId", "branchName city")
                .populate("mealId", "name category")
                .lean(),

            StockAdjustment.find()
                .populate("branchId", "branchName city")
                .populate("mealId", "name category")
                .lean()
        ]);

        const movements = [
            ...restocks.map(item => ({
                type: "restock",
                date: item.createdAt,
                branch: item.branchId,
                meal: item.mealId,
                quantity: item.quantityReceived,
                stockBefore: item.stockBefore,
                stockAfter: item.stockAfter,
                reason: item.notes || "Stock delivery",
                supplier: item.supplier
            })),

            ...transfers.map(item => ({
                type: "transfer",
                date: item.createdAt,
                fromBranch: item.fromBranchId,
                toBranch: item.toBranchId,
                meal: item.mealId,
                quantity: item.quantityTransferred,
                stockBefore: item.stockBeforeTransfer,
                stockAfter: item.stockAfterTransfer,
                reason: item.notes || "Branch stock transfer"
            })),

            ...adjustments.map(item => ({
                type: `adjustment - ${item.adjustmentType}`,
                date: item.createdAt,
                branch: item.branchId,
                meal: item.mealId,
                quantity: item.quantityAdjusted,
                stockBefore: item.stockBefore,
                stockAfter: item.stockAfter,
                reason: item.reason
            }))
        ];

        movements.sort((a, b) =>
            new Date(b.date) - new Date(a.date)
        );

        res.json({
            success: true,
            totalMovements: movements.length,
            movements
        });

    } catch (error) {
        console.error("Error fetching stock movements:", error);

        res.status(500).json({
            success: false,
            message: "Unable to load stock movement history."
        });
    }
});


// FOODIES STOCK REPORTS API
app.get("/api/admin/stock-reports", requireAdmin, async (req, res) => {
    try {
        const [
            inventory,
            totalRestocks,
            totalTransfers,
            totalAdjustments,
            expiredBatches,
            expiringBatches
        ] = await Promise.all([

            BranchInventory.find()
                .populate("branchId", "branchName city")
                .populate("mealId", "name category")
                .lean(),

            Restock.countDocuments(),

            StockTransfer.countDocuments(),

            StockAdjustment.countDocuments(),

            InventoryBatch.find({
                remainingQuantity: { $gt: 0 },
                expiryDate: { $lt: new Date() }
            }).lean(),

            InventoryBatch.find({
                remainingQuantity: { $gt: 0 },
                expiryDate: {
                    $gte: new Date(),
                    $lte: new Date(Date.now() + 30 * 24 * 60 * 60 * 1000)
                }
            }).lean()
        ]);

        const totalStockQuantity = inventory.reduce(
            (total, item) => total + item.stockQuantity,
            0
        );

        const branchReports = {};

        inventory.forEach(item => {
            if (!item.branchId) return;

            const branchId = item.branchId._id.toString();

            if (!branchReports[branchId]) {
                branchReports[branchId] = {
                    branchName: item.branchId.branchName,
                    city: item.branchId.city,
                    totalStock: 0,
                    mealCount: 0,
                    lowStockCount: 0,
                    outOfStockCount: 0
                };
            }

            branchReports[branchId].totalStock += item.stockQuantity;
            branchReports[branchId].mealCount++;

            if (item.stockQuantity === 0 || !item.isAvailable) {
                branchReports[branchId].outOfStockCount++;
            } else if (
                item.stockQuantity <= item.lowStockThreshold
            ) {
                branchReports[branchId].lowStockCount++;
            }
        });

        res.json({
            success: true,

            summary: {
                totalStockQuantity,
                totalInventoryRecords: inventory.length,
                totalRestocks,
                totalTransfers,
                totalAdjustments,
                expiredBatchCount: expiredBatches.length,
                expiredStockQuantity: expiredBatches.reduce(
                    (total, batch) => total + batch.remainingQuantity,
                    0
                ),
                expiringSoonBatchCount: expiringBatches.length,
                expiringSoonStockQuantity: expiringBatches.reduce(
                    (total, batch) => total + batch.remainingQuantity,
                    0
                )
            },

            branchReports: Object.values(branchReports)
        });

    } catch (error) {
        console.error("Error generating stock reports:", error);

        res.status(500).json({
            success: false,
            message: "Unable to generate stock reports."
        });
    }
});

// ======================================
 // FOODIES STOCK TRANSFER API
 // ======================================

 // ADMIN: TRANSFER STOCK BETWEEN FOODIES BRANCHES
 app.post("/api/admin/stock-transfers", requireAdmin, async (req, res) => {
     try {
         const {
             fromBranchId,
             toBranchId,
             mealId,
             quantityTransferred,
             notes
         } = req.body;

         if (
             !mongoose.Types.ObjectId.isValid(fromBranchId) ||
             !mongoose.Types.ObjectId.isValid(toBranchId) ||
             !mongoose.Types.ObjectId.isValid(mealId)
         ) {
             return res.status(400).json({
                 success: false,
                 message: "Invalid branch or meal ID."
             });
         }

         if (fromBranchId === toBranchId) {
             return res.status(400).json({
                 success: false,
                 message: "You cannot transfer stock to the same branch."
             });
         }

         const quantity = Number(quantityTransferred);

         if (!Number.isInteger(quantity) || quantity <= 0) {
             return res.status(400).json({
                 success: false,
                 message: "Transfer quantity must be a whole number greater than zero."
             });
         }

         const [fromBranch, toBranch, meal] = await Promise.all([
             Branch.findById(fromBranchId),
             Branch.findById(toBranchId),
             Meal.findById(mealId)
         ]);

         if (!fromBranch || !toBranch || !meal) {
             return res.status(404).json({
                 success: false,
                 message: "Sending branch, receiving branch or meal not found."
             });
         }

         const session = await mongoose.startSession();

         try {
             let transferResult;

             await session.withTransaction(async () => {
                 const sourceInventory = await BranchInventory.findOne({
                     branchId: fromBranchId,
                     mealId
                 }).session(session);

                 const destinationInventory = await BranchInventory.findOne({
                     branchId: toBranchId,
                     mealId
                 }).session(session);

                 if (!sourceInventory) {
                     throw new Error("This meal is not in the sending branch inventory.");
                 }

                 if (sourceInventory.stockQuantity < quantity) {
                     throw new Error("Insufficient stock in the sending branch.");
                 }

                 if (!destinationInventory) {
                     throw new Error("Add this meal to the receiving branch inventory before transferring stock.");
                 }

                 const sourceBefore = sourceInventory.stockQuantity;
                 const destinationBefore = destinationInventory.stockQuantity;

                 sourceInventory.stockQuantity -= quantity;
                 sourceInventory.isAvailable = sourceInventory.stockQuantity > 0;

                 destinationInventory.stockQuantity += quantity;
                 destinationInventory.isAvailable = destinationInventory.stockQuantity > 0;

                 await sourceInventory.save({ session });
                 await destinationInventory.save({ session });

                 const [transfer] = await StockTransfer.create([{
                     fromBranchId,
                     toBranchId,
                     mealId,
                     quantityTransferred: quantity,
                     stockBeforeTransfer: sourceBefore,
                     stockAfterTransfer: sourceInventory.stockQuantity,
                     notes: notes || "",
                     status: "completed"
                 }], { session });

                 transferResult = {
                     transfer,
                     sourceBefore,
                     sourceAfter: sourceInventory.stockQuantity,
                     destinationBefore,
                     destinationAfter: destinationInventory.stockQuantity
                 };
             });

             res.status(201).json({
                 success: true,
                 message: "Stock transferred successfully between Foodies branches.",
                 ...transferResult
             });

         } finally {
             await session.endSession();
         }

     } catch (error) {
         console.error("Error transferring stock:", error);

         const message = error.message.includes("Insufficient stock") ||
             error.message.includes("not in the sending branch") ||
             error.message.includes("receiving branch inventory") ||
             error.message.includes("same branch")
             ? error.message
             : "Unable to transfer stock. Please try again.";

         res.status(400).json({
             success: false,
             message
         });
     }
 });


// ======================================
// ADMIN: GET STOCK TRANSFER HISTORY
// ======================================

app.get("/api/admin/stock-transfers", requireAdmin, async (req, res) => {
    try {
        const transfers = await StockTransfer.find()
            .populate("fromBranchId", "branchName city")
            .populate("toBranchId", "branchName city")
            .populate("mealId", "name category")
            .sort({ createdAt: -1 });

        res.json({
            success: true,
            totalTransfers: transfers.length,
            transfers
        });

    } catch (error) {
        console.error("Error fetching stock transfer history:", error);

        res.status(500).json({
            success: false,
            message: "Unable to load stock transfer history."
        });
    }
});

// Limit repeated admin login attempts
const adminLoginLimiter = rateLimit({
    windowMs: 15 * 60 * 1000,
    limit: 5,
    standardHeaders: "draft-8",
    legacyHeaders: false,
    message: {
        error: "Too many login attempts. Please try again in 15 minutes."
    }
});

// Admin login
app.post("/api/admin/login", adminLoginLimiter, async (req, res, next) => {
    console.log("ADMIN LOGIN ROUTE REACHED");
  try {
    const { username, password } = req.body || {};

    if (
      typeof username !== "string" ||
      typeof password !== "string" ||
      !process.env.ADMIN_USERNAME ||
      !process.env.ADMIN_PASSWORD_HASH
    ) {
      return res.status(400).json({
        error: "Please provide valid login details.",
      });
    }

    const validUsername =
    username.trim() === process.env.ADMIN_USERNAME.trim();

    const validPassword = await bcrypt.compare(
      password,
      process.env.ADMIN_PASSWORD_HASH
    );

    if (!validUsername || !validPassword) {
      return res.status(401).json({
        error: "Incorrect username or password.",
      });
    }

    req.session.regenerate(async (error) => {
      if (error) return next(error);

      req.session.isAdmin = true;
      req.session.adminUsername = username;
      try {
    await Activity.create({
        action: "admin_login",
        description: "Administrator logged in",
        userName: username.trim()
    });
} catch (activityError) {
    console.error("Activity log error:", activityError);
}

      req.session.save((error) => {
        if (error) return next(error);

        return res.json({
          message: "Login successful.",
        });
      });
    });

  } catch (error) {
    next(error);
  }
});


// ADMIN: GET ALL MEALS
app.get("/api/admin/meals", requireAdmin, async (req, res) => {
    try {
        const meals = await Meal.find()
            .select("-__v")
            .sort({ name: 1 });

        res.json({
            success: true,
            meals
        });

    } catch (error) {
        console.error("Error fetching admin meals:", error);

        res.status(500).json({
            success: false,
            message: "Unable to load meals."
        });
    }
});

// ADMIN: GET ALL FOODIES BRANCHES
app.get("/api/admin/branches", requireAdmin, async (req, res) => {
    try {
        const branches = await Branch.find()
            .select("-__v")
            .sort({ createdAt: -1 });

        res.json({
            success: true,
            branches
        });

    } catch (error) {
        console.error("Error fetching branches:", error);

        res.status(500).json({
            success: false,
            message: "Unable to load branches."
        });
    }
});

// PUBLIC: GET ACTIVE FOODIES BRANCHES
app.get("/api/branches", async (req, res) => {
    try {
        const branches = await Branch.find({ isActive: true })
            .select("branchName branchCode city state")
            .sort({ branchName: 1 });

        res.json({
            success: true,
            branches
        });

    } catch (error) {
        console.error("Error fetching public branches:", error);

        res.status(500).json({
            success: false,
            message: "Unable to load Foodies branches."
        });
    }
});

// ADMIN: CREATE FOODIES BRANCH
app.post("/api/admin/branches", requireAdmin, async (req, res) => {
    try {
        const {
            branchName,
            branchCode,
            state,
            city,
            address,
            phone
        } = req.body;

        if (!branchName || !branchCode || !state || !city) {
            return res.status(400).json({
                success: false,
                message: "Branch name, code, state and city are required."
            });
        }

        const branch = await Branch.create({
            branchName,
            branchCode,
            state,
            city,
            address: address || "",
            phone: phone || "",
            isActive: false,
            isDefault: false
        });

        res.status(201).json({
            success: true,
            message: "Branch created successfully. It is currently inactive.",
            branch
        });

    } catch (error) {
        console.error("Error creating branch:", error);

        if (error.code === 11000) {
            return res.status(409).json({
                success: false,
                message: "A branch with this code already exists."
            });
        }

        res.status(500).json({
            success: false,
            message: "Unable to create branch."
        });
    }
});

 // ADMIN: UPDATE FOODIES BRANCH
app.put("/api/admin/branches/:id", requireAdmin, async (req, res) => {
    try {
        const {
            branchName,
            branchCode,
            state,
            city,
            address,
            phone
        } = req.body;

        const branch = await Branch.findById(req.params.id);

        if (!branch) {
            return res.status(404).json({
                success: false,
                message: "Branch not found."
            });
        }

        if (branchName !== undefined) branch.branchName = branchName;
        if (branchCode !== undefined) branch.branchCode = branchCode;
        if (state !== undefined) branch.state = state;
        if (city !== undefined) branch.city = city;
        if (address !== undefined) branch.address = address;
        if (phone !== undefined) branch.phone = phone;

        await branch.save();

        res.json({
            success: true,
            message: "Branch updated successfully.",
            branch
        });

    } catch (error) {
        console.error("Error updating branch:", error);

        if (error.code === 11000) {
            return res.status(409).json({
                success: false,
                message: "That branch code is already in use."
            });
        }

        res.status(500).json({
            success: false,
            message: "Unable to update branch."
        });
    }
});

 // ======================================
 // FOODIES BRANCH INVENTORY API
 // ======================================

// ADMIN: ADD MEAL TO BRANCH INVENTORY
app.post("/api/admin/branch-inventory", requireAdmin, async (req, res) => {
    try {
        const {
            branchId,
            mealId,
            stockQuantity,
            lowStockThreshold
        } = req.body;

        if (!mongoose.Types.ObjectId.isValid(branchId) ||
            !mongoose.Types.ObjectId.isValid(mealId)) {
            return res.status(400).json({
                success: false,
                message: "Invalid branch or meal ID."
            });
        }

        const quantity = Number(stockQuantity);
        const threshold = Number(lowStockThreshold);

        if (!Number.isInteger(quantity) || quantity < 0 ||
            !Number.isInteger(threshold) || threshold < 0) {
            return res.status(400).json({
                success: false,
                message: "Stock quantity and low-stock threshold must be whole numbers of zero or greater."
            });
        }

        const branch = await Branch.findById(branchId);

        if (!branch) {
            return res.status(404).json({
                success: false,
                message: "Branch not found."
            });
        }

        const meal = await Meal.findById(mealId);

        if (!meal) {
            return res.status(404).json({
                success: false,
                message: "Meal not found."
            });
        }

        const existingInventory = await BranchInventory.findOne({
            branchId,
            mealId
        });

        if (existingInventory) {
            return res.status(409).json({
                success: false,
                message: "This meal already exists in this branch's inventory. Update its stock instead."
            });
        }

        const inventory = await BranchInventory.create({
            branchId,
            mealId,
            stockQuantity: quantity,
            lowStockThreshold: threshold,
            isAvailable: quantity > 0
        });

        res.status(201).json({
            success: true,
            message: "Meal added to branch inventory successfully.",
            inventory
        });

    } catch (error) {
        console.error("Error adding branch inventory:", error);

        if (error.code === 11000) {
            return res.status(409).json({
                success: false,
                message: "This meal already exists in this branch's inventory."
            });
        }

        res.status(500).json({
            success: false,
            message: "Unable to add meal to branch inventory."
        });
    }
});


 // ADMIN: GET INVENTORY FOR A SELECTED BRANCH
app.get("/api/admin/branch-inventory/:branchId", requireAdmin, async (req, res) => {
    try {
        const { branchId } = req.params;

        if (!mongoose.Types.ObjectId.isValid(branchId)) {
            return res.status(400).json({
                success: false,
                message: "Invalid branch ID."
            });
        }

        const branch = await Branch.findById(branchId);

        if (!branch) {
            return res.status(404).json({
                success: false,
                message: "Branch not found."
            });
        }

        const inventory = await BranchInventory.find({ branchId })
            .populate("mealId", "name category priceNGN")
            .sort({ createdAt: -1 });

        res.json({
            success: true,
            branch: branch.branchName,
            inventory
        });

    } catch (error) {
        console.error("Error fetching branch inventory:", error);

        res.status(500).json({
            success: false,
            message: "Unable to load branch inventory."
        });
    }
});

// ADMIN: GET LOW STOCK ALERTS ACROSS ALL FOODIES BRANCHES
app.get("/api/admin/low-stock-alerts", requireAdmin, async (req, res) => {
    try {
        const alerts = await BranchInventory.find({
            $or: [
                { stockQuantity: 0 },
                {
                    $expr: {
                        $lte: ["$stockQuantity", "$lowStockThreshold"]
                    }
                },
                { isAvailable: false }
            ]
        })
            .populate("branchId", "branchName city")
            .populate("mealId", "name category")
            .sort({ stockQuantity: 1 });

        res.json({
            success: true,
            totalAlerts: alerts.length,
            alerts
        });

    } catch (error) {
        console.error("Error fetching low stock alerts:", error);

        res.status(500).json({
            success: false,
            message: "Unable to load low stock alerts."
        });
    }
});

// ADMIN: GET EXPIRING AND EXPIRED STOCK BATCHES
app.get("/api/admin/expiry-alerts", requireAdmin, async (req, res) => {
    try {
        const now = new Date();

        const thirtyDaysFromNow = new Date();
        thirtyDaysFromNow.setDate(thirtyDaysFromNow.getDate() + 30);

        const alerts = await InventoryBatch.find({
            remainingQuantity: { $gt: 0 },
            expiryDate: { $lte: thirtyDaysFromNow }
        })
            .populate("branchId", "branchName city")
            .populate("mealId", "name category")
            .sort({ expiryDate: 1 });

        const expired = alerts.filter(
            batch => batch.expiryDate < now
        );

        const expiringSoon = alerts.filter(
            batch => batch.expiryDate >= now
        );

        res.json({
            success: true,
            totalAlerts: alerts.length,
            expiredCount: expired.length,
            expiringSoonCount: expiringSoon.length,
            alerts
        });

    } catch (error) {
        console.error("Error fetching expiry alerts:", error);

        res.status(500).json({
            success: false,
            message: "Unable to load expiry alerts."
        });
    }
});

// ADMIN: ACTIVATE OR DEACTIVATE FOODIES BRANCH
app.patch("/api/admin/branches/:id/status", requireAdmin, async (req, res) => {
    try {
        const { isActive } = req.body;

        if (typeof isActive !== "boolean") {
            return res.status(400).json({
                success: false,
                message: "Please provide a valid branch status."
            });
        }

        const branch = await Branch.findById(req.params.id);

        if (!branch) {
            return res.status(404).json({
                success: false,
                message: "Branch not found."
            });
        }

        if (branch.isDefault && !isActive) {
            return res.status(400).json({
                success: false,
                message: "The default branch cannot be deactivated."
            });
        }

        branch.isActive = isActive;
        await branch.save();

        res.json({
            success: true,
            message: isActive
                ? "Branch activated successfully."
                : "Branch deactivated successfully.",
            branch
        });

    } catch (error) {
        console.error("Error changing branch status:", error);

        res.status(500).json({
            success: false,
            message: "Unable to change branch status."
        });
    }
});

// ADMIN: SET DEFAULT FOODIES BRANCH
app.patch("/api/admin/branches/:id/default", requireAdmin, async (req, res) => {
    try {
        const branch = await Branch.findById(req.params.id);

        if (!branch) {
            return res.status(404).json({
                success: false,
                message: "Branch not found."
            });
        }

        if (!branch.isActive) {
            return res.status(400).json({
                success: false,
                message: "Only active branches can be selected as default."
            });
        }

        await Branch.updateMany(
            { isDefault: true },
            { $set: { isDefault: false } }
        );

        branch.isDefault = true;
        await branch.save();

        res.json({
            success: true,
            message: `${branch.branchName} is now the default branch.`,
            branch
        });

    } catch (error) {
        console.error("Error setting default branch:", error);

        res.status(500).json({
            success: false,
            message: "Unable to set default branch."
        });
    }
});

// ADMIN: GET INVENTORY FOR A FOODIES BRANCH
app.get("/api/admin/branches/:id/inventory", requireAdmin, async (req, res) => {
    try {
        const branch = await Branch.findById(req.params.id);

        if (!branch) {
            return res.status(404).json({
                success: false,
                message: "Branch not found."
            });
        }

        const inventory = await BranchInventory.find({
            branchId: branch._id
        })
            .populate("mealId")
            .sort({ createdAt: -1 });

        res.json({
            success: true,
            branch,
            inventory
        });

    } catch (error) {
        console.error("Error fetching branch inventory:", error);

        res.status(500).json({
            success: false,
            message: "Unable to load branch inventory."
        });
    }
});

// ADMIN: ADD MEAL TO BRANCH INVENTORY
app.post("/api/admin/branches/:id/inventory", requireAdmin, async (req, res) => {
    try {
        const { mealId, stockQuantity, lowStockThreshold } = req.body;

        if (!mongoose.Types.ObjectId.isValid(req.params.id) ||
            !mongoose.Types.ObjectId.isValid(mealId)) {
            return res.status(400).json({
                success: false,
                message: "Invalid branch or meal ID."
            });
        }

        if (!Number.isInteger(stockQuantity) || stockQuantity < 0) {
            return res.status(400).json({
                success: false,
                message: "Stock quantity must be a whole number of zero or more."
            });
        }

        if (lowStockThreshold !== undefined &&
            (!Number.isInteger(lowStockThreshold) || lowStockThreshold < 0)) {
            return res.status(400).json({
                success: false,
                message: "Low-stock threshold must be a whole number of zero or more."
            });
        }

        const branch = await Branch.findById(req.params.id);
        const meal = await Meal.findById(mealId);

        if (!branch || !meal) {
            return res.status(404).json({
                success: false,
                message: "Branch or meal not found."
            });
        }

        const inventory = await BranchInventory.create({
            branchId: branch._id,
            mealId: meal._id,
            stockQuantity,
            lowStockThreshold: lowStockThreshold ?? 5,
            isAvailable: true
        });

        res.status(201).json({
            success: true,
            message: "Meal added to branch inventory.",
            inventory
        });

    } catch (error) {
        console.error("Error adding branch inventory:", error);

        if (error.code === 11000) {
            return res.status(409).json({
                success: false,
                message: "This meal already exists in this branch's inventory. Update its stock instead."
            });
        }

        res.status(500).json({
            success: false,
            message: "Unable to add meal to branch inventory."
        });
    }
});

// ADMIN: UPDATE BRANCH INVENTORY
app.put("/api/admin/branches/:id/inventory/:inventoryId", requireAdmin, async (req, res) => {
    try {
        const { stockQuantity, lowStockThreshold, isAvailable } = req.body;

        if (!mongoose.Types.ObjectId.isValid(req.params.id) ||
            !mongoose.Types.ObjectId.isValid(req.params.inventoryId)) {
            return res.status(400).json({
                success: false,
                message: "Invalid branch or inventory ID."
            });
        }

        if (stockQuantity !== undefined &&
            (!Number.isInteger(stockQuantity) || stockQuantity < 0)) {
            return res.status(400).json({
                success: false,
                message: "Stock quantity must be a whole number of zero or more."
            });
        }

        if (lowStockThreshold !== undefined &&
            (!Number.isInteger(lowStockThreshold) || lowStockThreshold < 0)) {
            return res.status(400).json({
                success: false,
                message: "Low-stock threshold must be a whole number of zero or more."
            });
        }

        if (isAvailable !== undefined && typeof isAvailable !== "boolean") {
            return res.status(400).json({
                success: false,
                message: "Please provide a valid availability status."
            });
        }

        const inventory = await BranchInventory.findOne({
            _id: req.params.inventoryId,
            branchId: req.params.id
        });

        if (!inventory) {
            return res.status(404).json({
                success: false,
                message: "Inventory record not found for this branch."
            });
        }

       if (stockQuantity !== undefined) {
    inventory.stockQuantity = stockQuantity;

    // Automatically mark meal unavailable when stock reaches zero
    inventory.isAvailable = stockQuantity > 0;
}

if (lowStockThreshold !== undefined) {
    inventory.lowStockThreshold = lowStockThreshold;
}

// Allow manual availability changes only when stock is above zero
if (isAvailable !== undefined) {
    if (isAvailable === true && inventory.stockQuantity === 0) {
        return res.status(400).json({
            success: false,
            message: "You cannot make a meal available when its stock is zero."
        });
    }

    inventory.isAvailable = isAvailable;
}

        await inventory.save();

        res.json({
            success: true,
            message: "Branch inventory updated successfully.",
            inventory
        });

    } catch (error) {
        console.error("Error updating branch inventory:", error);

        res.status(500).json({
            success: false,
            message: "Unable to update branch inventory."
        });
    }
});

// ADMIN: DELETE A MEAL FROM BRANCH INVENTORY
app.delete(
    "/api/admin/branches/:id/inventory/:inventoryId",
    requireAdmin,
    async (req, res) => {
        try {
            const { id, inventoryId } = req.params;

            if (
                !mongoose.Types.ObjectId.isValid(id) ||
                !mongoose.Types.ObjectId.isValid(inventoryId)
            ) {
                return res.status(400).json({
                    success: false,
                    message: "Invalid branch or inventory ID."
                });
            }

            const inventory = await BranchInventory.findOneAndDelete({
                _id: inventoryId,
                branchId: id
            });

            if (!inventory) {
                return res.status(404).json({
                    success: false,
                    message: "Inventory item not found."
                });
            }

            res.json({
                success: true,
                message: "Meal removed from branch inventory successfully."
            });

        } catch (error) {
            console.error("Error deleting branch inventory:", error);

            res.status(500).json({
                success: false,
                message: "Unable to delete inventory item."
            });
        }
    }
);

// ======================================
// FOODIES RESTOCK MANAGEMENT API
// ======================================

// ADMIN: RECORD A NEW STOCK DELIVERY
app.post("/api/admin/restocks", requireAdmin, async (req, res) => {
    try {
       const {
    branchId,
    mealId,
    quantityReceived,
    supplier,
    deliveryDate,
    expiryDate,
    notes
} = req.body;

        if (
            !mongoose.Types.ObjectId.isValid(branchId) ||
            !mongoose.Types.ObjectId.isValid(mealId)
        ) {
            return res.status(400).json({
                success: false,
                message: "Invalid branch or meal ID."
            });
        }

        const quantity = Number(quantityReceived);

        if (!Number.isInteger(quantity) || quantity <= 0) {
            return res.status(400).json({
                success: false,
                message: "Restock quantity must be a whole number greater than zero."
            });
        }

        if (!supplier || !supplier.trim()) {
            return res.status(400).json({
                success: false,
                message: "Supplier name is required."
            });
        }

        const branch = await Branch.findById(branchId);
        const meal = await Meal.findById(mealId);

        if (!branch || !meal) {
            return res.status(404).json({
                success: false,
                message: "Branch or meal not found."
            });
        }

        const parsedDeliveryDate = deliveryDate
            ? new Date(deliveryDate)
            : new Date();

        if (Number.isNaN(parsedDeliveryDate.getTime())) {
            return res.status(400).json({
                success: false,
                message: "Invalid delivery date."
            });
        }

        const parsedExpiryDate = new Date(expiryDate);

if (!expiryDate || Number.isNaN(parsedExpiryDate.getTime())) {
    return res.status(400).json({
        success: false,
        message: "A valid expiry date is required."
    });
}

if (parsedExpiryDate <= parsedDeliveryDate) {
    return res.status(400).json({
        success: false,
        message: "Expiry date must be after the delivery date."
    });
}
        const inventory = await BranchInventory.findOne({
            branchId,
            mealId
        });

        if (!inventory) {
            return res.status(404).json({
                success: false,
                message: "This meal is not yet in the selected branch inventory. Add it first."
            });
        }

        const stockBefore = inventory.stockQuantity;
        const stockAfter = stockBefore + quantity;

        inventory.stockQuantity = stockAfter;
        inventory.isAvailable = stockAfter > 0;

        await inventory.save();

      let restock;

try {
    restock = await Restock.create({
                branchId,
                mealId,
                quantityReceived: quantity,
                stockBefore,
                stockAfter,
                supplier: supplier.trim(),
                deliveryDate: parsedDeliveryDate,
                notes: notes || ""
            });

            await InventoryBatch.create({
    branchId,
    mealId,
    quantityReceived: quantity,
    remainingQuantity: quantity,
    receivedDate: parsedDeliveryDate,
    expiryDate: parsedExpiryDate,
    supplier: supplier.trim(),
    notes: notes || ""
});
            res.status(201).json({
                success: true,
                message: "Stock delivery recorded and inventory updated successfully.",
                restock,
                stockBefore,
                stockAfter
            });

        } catch (error) {
    // Delete the restock record if it was already created
    if (restock) {
        await Restock.findByIdAndDelete(restock._id);
    }

    // Restore original inventory
    inventory.stockQuantity = stockBefore;
    inventory.isAvailable = stockBefore > 0;

    await inventory.save();

    throw error;
}
    } catch (error) {
        console.error("Error recording restock:", error);

        res.status(500).json({
            success: false,
            message: "Unable to record stock delivery."
        });
    }
});


// ADMIN: GET RESTOCK DELIVERY HISTORY
app.get("/api/admin/restocks", requireAdmin, async (req, res) => {
    try {
        const restocks = await Restock.find()
            .populate("branchId", "branchName city")
            .populate("mealId", "name category")
            .sort({ deliveryDate: -1, createdAt: -1 });

        res.json({
            success: true,
            totalRestocks: restocks.length,
            restocks
        });

    } catch (error) {
        console.error("Error fetching restock history:", error);

        res.status(500).json({
            success: false,
            message: "Unable to load restock history."
        });
    }
});

// ADMIN: UPDATE AN EXISTING MEAL
app.put("/api/admin/meals/:id", requireAdmin, async (req, res) => {
    try {
        const { id } = req.params;

        if (!mongoose.Types.ObjectId.isValid(id)) {
            return res.status(400).json({
                success: false,
                message: "Invalid meal ID."
            });
        }

        // GET THE EXISTING MEAL BEFORE UPDATING
        const existingMeal = await Meal.findById(id).select("image");

        if (!existingMeal) {
            return res.status(404).json({
                success: false,
                message: "Meal not found."
            });
        }

        const oldImage = existingMeal.image;

        const allowedFields = [
            "name",
            "description",
            "image",
            "category",
            "tags",
            "priceNGN",
            "priceUSD",
            "isAvailable"
        ];

        const updates = {};

        for (const field of allowedFields) {
            if (Object.prototype.hasOwnProperty.call(req.body, field)) {
                updates[field] = req.body[field];
            }
        }

        if (Object.keys(updates).length === 0) {
            return res.status(400).json({
                success: false,
                message: "No valid meal information provided."
            });
        }

        if (
            ("priceNGN" in updates &&
                (!Number.isFinite(updates.priceNGN) || updates.priceNGN < 0)) ||
            ("priceUSD" in updates &&
                (!Number.isFinite(updates.priceUSD) || updates.priceUSD < 0))
        ) {
            return res.status(400).json({
                success: false,
                message: "Meal prices must be valid numbers greater than or equal to zero."
            });
        }

        const updatedMeal = await Meal.findByIdAndUpdate(
            id,
            { $set: updates },
            {
                new: true,
                runValidators: true
            }
        ).select("-__v");

        if (!updatedMeal) {
            return res.status(404).json({
                success: false,
                message: "Meal not found."
            });
        }

        // DELETE THE OLD IMAGE ONLY AFTER A SUCCESSFUL UPDATE

        if (
            updates.image &&
            oldImage !== updates.image &&
            /^\/?Assets\/meals\//.test(oldImage)
        ) {
            const oldImagePath = path.join(
                __dirname,
                "Assets",
                "meals",
                path.basename(oldImage)
            );

            try {
                await fs.promises.unlink(oldImagePath);
                console.log("Old meal image deleted:", oldImagePath);
            } catch (fileError) {
                if (fileError.code !== "ENOENT") {
                    console.error("Unable to delete old meal image:", fileError);
                }
            }
        }

        res.json({
            success: true,
            message: "Meal updated successfully.",
            meal: updatedMeal
        });

    } catch (error) {
        console.error("Error updating meal:", error);

        res.status(400).json({
            success: false,
            message: "Unable to update meal. Please check the information."
        });
    }
});

 // ADMIN: UPLOAD MEAL IMAGE

app.post(
    "/api/admin/meals/upload-image",
    requireAdmin,
    uploadMealImage.single("mealImage"),
    (req, res) => {
        if (!req.file) {
            return res.status(400).json({
                success: false,
                message: "Please select a meal image."
            });
        }

        res.status(201).json({
            success: true,
            message: "Meal image uploaded successfully.",
            image: `/Assets/meals/${req.file.filename}`
        });
    }
);

// ADD NEW MEAL
app.post("/api/admin/meals", requireAdmin, async (req, res) => {
    try {
        const {
            name,
            description,
            image,
            category,
            priceNGN,
            priceUSD,
            isAvailable
        } = req.body;

        if (
            typeof name !== "string" || !name.trim() ||
            typeof description !== "string" || !description.trim() ||
            typeof image !== "string" || !image.trim() ||
            typeof category !== "string" || !category.trim()
        ) {
            return res.status(400).json({
                success: false,
                message: "Please provide all required meal information."
            });
        }

        if (
            !Number.isFinite(priceNGN) || priceNGN < 0 ||
            !Number.isFinite(priceUSD) || priceUSD < 0
        ) {
            return res.status(400).json({
                success: false,
                message: "Please enter valid meal prices."
            });
        }

        const newMeal = await Meal.create({
            name: name.trim(),
            description: description.trim(),
            image: image.trim(),
            category: category.trim(),
            priceNGN,
            priceUSD,
            isAvailable: Boolean(isAvailable),
            tags: []
        });

        res.status(201).json({
            success: true,
            message: "New meal added successfully.",
            meal: newMeal
        });

    } catch (error) {
        console.error("Error adding new meal:", error);

        if (error.code === 11000) {
            return res.status(409).json({
                success: false,
                message: "A meal with this name already exists."
            });
        }

        res.status(400).json({
            success: false,
            message: "Unable to add meal. Please check the information."
        });
    }
});

// Admin logout
app.post("/api/admin/logout", requireAdmin, (req, res, next) => {
    req.session.destroy((error) => {
        if (error) return next(error);

        res.clearCookie("foodies.admin.sid", {
            httpOnly: true,
            path: "/",
            secure: process.env.NODE_ENV === "production",
            sameSite: "strict",
        });

        return res.json({
            message: "Logged out successfully.",
        });
    });
});

// CSV Export
app.get("/api/signups/export", requireAdmin, async (req, res, next) => {
    try {
        const signups = await Signup.find()
            .select("fullName email referralSource createdAt")
            .sort({ createdAt: -1 })
            .lean();

        const escapeCSV = (value) => {
            let text = String(value ?? "");

            // Protect against spreadsheet formula injection
            if (/^[\s]*[=+\-@]/.test(text)) {
                text = "'" + text;
            }

            return '"' + text.replace(/"/g, '""') + '"';
        };

        const headers = [
            "Full Name",
            "Email",
            "Referral Source",
            "Signup Date"
        ];

        const rows = signups.map((user) => [
            user.fullName,
            user.email,
            user.referralSource,
            user.createdAt
                ? new Date(user.createdAt).toLocaleString("en-GB", {
                    timeZone: "Africa/Lagos",
                    day: "2-digit",
                    month: "2-digit",
                    year: "numeric",
                    hour: "2-digit",
                    minute: "2-digit",
                    hour12: false
                })
                : ""
        ]);

        const csv = [
            headers.map(escapeCSV).join(","),
            ...rows.map((row) => row.map(escapeCSV).join(","))
        ].join("\r\n");

        res.setHeader("Content-Type", "text/csv; charset=utf-8");

        res.setHeader(
            "Content-Disposition",
            'attachment; filename="foodies-registered-users.csv"'
        );

        return res.send("\uFEFF" + csv);

    } catch (error) {
        next(error);
    }
});

// Delete a registered user

app.delete("/api/signups/:id", requireAdmin, async (req, res, next) => {
    try {
        const userId = req.params.id;

        // Validate MongoDB ID
        if (!mongoose.Types.ObjectId.isValid(userId)) {
            return res.status(400).json({
                message: "Invalid user ID."
            });
        }

        // Find and delete the user
        const deletedUser = await Signup.findByIdAndDelete(userId);

        if (!deletedUser) {
            return res.status(404).json({
                message: "User not found."
            });
        }
try {
    await Activity.create({
        action: "user_deleted",
        description: `${deletedUser.fullName} account was deleted`,
        userName: deletedUser.fullName,
        userEmail: deletedUser.email
    });
} catch (activityError) {
    console.error("Activity log error:", activityError);
}
        return res.json({
            message: "User deleted successfully."
        });

    } catch (error) {
        next(error);
    }
});
console.log("DASHBOARD STATISTICS ROUTE LOADED");

// Foodies Dashboard Statistics
app.get("/api/dashboard/stats", requireAdmin, async (req, res, next) => {
    try {
        // Get today's date in Nigerian time
        const now = new Date();

        const lagosDate = new Intl.DateTimeFormat("en-CA", {
            timeZone: "Africa/Lagos",
            year: "numeric",
            month: "2-digit",
            day: "2-digit"
        }).format(now);

        const [year, month, day] = lagosDate.split("-").map(Number);

        // Lagos uses UTC+1
        const localMidnight = (y, m, d) =>
            new Date(Date.UTC(y, m - 1, d) - 60 * 60 * 1000);

        const todayStart = localMidnight(year, month, day);

        // Monday is the first day of the week
        const calendarDate = new Date(Date.UTC(year, month - 1, day));
        const dayOfWeek = (calendarDate.getUTCDay() + 6) % 7;

        const weekStart = localMidnight(
            year,
            month,
            day - dayOfWeek
        );

        const monthStart = localMidnight(year, month, 1);

        const previousMonthStart = localMidnight(
            year,
            month - 1,
            1
        );

        const twelveMonthsStart = localMidnight(
            year,
            month - 11,
            1
        );

        const nextMonthStart = localMidnight(
            year,
            month + 1,
            1
        );

        const sevenDaysStart = localMidnight(
            year,
            month,
            day - 6
        );

        const [
            totalUsers,
            todayUsers,
            weekUsers,
            monthUsers,
            previousMonthUsers,
            dailyRegistrations,
            referralStats,
            monthlyRegistrations
        ] = await Promise.all([

            Signup.countDocuments(),

            Signup.countDocuments({
                createdAt: { $gte: todayStart }
            }),

            Signup.countDocuments({
                createdAt: { $gte: weekStart }
            }),

            Signup.countDocuments({
                createdAt: { $gte: monthStart }
            }),

            Signup.countDocuments({
                createdAt: {
                    $gte: previousMonthStart,
                    $lt: monthStart
                }
            }),

            // Daily registrations
            Signup.aggregate([
                {
                    $match: {
                        createdAt: { $gte: sevenDaysStart }
                    }
                },
                {
                    $group: {
                        _id: {
                            $dateToString: {
                                format: "%Y-%m-%d",
                                date: "$createdAt",
                                timezone: "Africa/Lagos"
                            }
                        },
                        users: { $sum: 1 }
                    }
                },
                { $sort: { _id: 1 } }
            ]),

            // Registrations by referral source
            Signup.aggregate([
                {
                    $group: {
                        _id: "$referralSource",
                        users: { $sum: 1 }
                    }
                },
                { $sort: { users: -1 } }
            ]),

            // Monthly registrations for the last 12 months
            Signup.aggregate([
                {
                    $match: {
                        createdAt: {
                            $gte: twelveMonthsStart,
                            $lt: nextMonthStart
                        }
                    }
                },
                {
                    $group: {
                        _id: {
                            $dateToString: {
                                format: "%Y-%m",
                                date: "$createdAt",
                                timezone: "Africa/Lagos"
                            }
                        },
                        users: { $sum: 1 }
                    }
                },
                { $sort: { _id: 1 } }
            ])
        ]);

        // Fill in days with zero registrations
        const chartData = [];

        for (let i = 0; i < 7; i++) {
            const date = new Date(sevenDaysStart);
            date.setUTCDate(date.getUTCDate() + i);

            const dateLabel = new Intl.DateTimeFormat("en-CA", {
                timeZone: "Africa/Lagos",
                year: "numeric",
                month: "2-digit",
                day: "2-digit"
            }).format(date);

            const registration = dailyRegistrations.find(
                item => item._id === dateLabel
            );

            chartData.push({
                date: dateLabel,
                users: registration ? registration.users : 0
            });
        }

        // Fill in months with zero registrations
        const monthlyChartData = [];

        for (let i = 11; i >= 0; i--) {
            const date = new Date(
                Date.UTC(year, month - 1 - i, 1)
            );

            const monthLabel =
                `${date.getUTCFullYear()}-${String(
                    date.getUTCMonth() + 1
                ).padStart(2, "0")}`;

            const registration = monthlyRegistrations.find(
                item => item._id === monthLabel
            );

            monthlyChartData.push({
                month: monthLabel,
                users: registration ? registration.users : 0
            });
        }

        // Calculate monthly registration growth
        const growthPercentage = previousMonthUsers === 0
            ? null
            : Number(
                (
                    ((monthUsers - previousMonthUsers) /
                        previousMonthUsers) * 100
                ).toFixed(1)
            );

        return res.json({
            totalUsers,
            todayUsers,
            weekUsers,
            monthUsers,
            previousMonthUsers,
            growthPercentage,
            chartData,
            monthlyChartData,
            referralStats
        });

    } catch (error) {
        next(error);
    }
});

// Admin notifications: recent user registrations

app.get("/api/admin/notifications", requireAdmin, async (req, res, next) => {
    try {
        const since = req.query.since
            ? new Date(req.query.since)
            : new Date(0);

        const validSince = !isNaN(since.getTime())
            ? since
            : new Date(0);

        const [notifications, totalNotifications, unreadCount] =
            await Promise.all([

                Signup.find()
                    .sort({ createdAt: -1 })
                    .limit(10)
                    .select("fullName email createdAt"),

                Signup.countDocuments(),

                Signup.countDocuments({
                    createdAt: { $gt: validSince }
                })
            ]);

        res.json({
            totalNotifications,
            unreadCount,
            notifications
        });

    } catch (error) {
        next(error);
    }
});

// ADMIN: GET CUSTOMER ORDERS
app.get("/api/admin/orders", requireAdmin, async (req, res, next) => {
    try {
        const orders = await Order.find()
            .sort({ createdAt: -1 })
            .limit(100)
            .lean();

        return res.json({
            success: true,
            total: orders.length,
            orders
        });

    } catch (error) {
        console.error("Error fetching customer orders:", error);
        next(error);
    }
});

// GET LOGGED-IN CUSTOMER'S ORDER HISTORY
app.get("/api/orders/my", requireUser, async (req, res, next) => {
    try {
        const orders = await Order.find({
            userId: req.session.userId
        })
        .sort({ createdAt: -1 })
        .limit(100)
        .lean();

        return res.json({
            success: true,
            total: orders.length,
            orders
        });

    } catch (error) {
        console.error("Error fetching customer order history:", error);
        next(error);
    }
});

// ADMIN: UPDATE CUSTOMER ORDER STATUS
app.put("/api/admin/orders/:id/status", requireAdmin, async (req, res, next) => {
    let session;

    try {
        const orderId = req.params.id;

        const allowedStatuses = [
            "Pending",
            "Confirmed",
            "Preparing",
            "Delivered",
            "Cancelled"
        ];

        const { status } = req.body;

        if (!mongoose.Types.ObjectId.isValid(orderId)) {
            return res.status(400).json({
                success: false,
                message: "Invalid order ID."
            });
        }

        if (!allowedStatuses.includes(status)) {
            return res.status(400).json({
                success: false,
                message: "Invalid order status."
            });
        }

        session = await mongoose.startSession();

        let updatedOrder;

        await session.withTransaction(async () => {

            // FIND THE CUSTOMER ORDER
            const order = await Order.findById(orderId).session(session);

            if (!order) {
                const error = new Error("Order not found.");
                error.statusCode = 404;
                throw error;
            }

            // A CANCELLED ORDER MUST BE CONFIRMED AGAIN BEFORE IT CAN PROGRESS
            if (
                order.status === "Cancelled" &&
                status !== "Cancelled" &&
                status !== "Confirmed"
            ) {
                const error = new Error(
                    "This order is cancelled. Confirm it again before changing its status."
                );
                error.statusCode = 400;
                throw error;
            }

            // COMBINE ORDER QUANTITIES BY MEAL
            const quantitiesByMeal = new Map();

            for (const item of order.items) {
                if (
                    !item.mealId ||
                    !Number.isInteger(item.quantity) ||
                    item.quantity < 1
                ) {
                    const error = new Error(
                        "This order has missing or invalid meal information. Stock cannot be updated."
                    );
                    error.statusCode = 400;
                    throw error;
                }

                const mealId = item.mealId.toString();

                quantitiesByMeal.set(
                    mealId,
                    (quantitiesByMeal.get(mealId) || 0) + item.quantity
                );
            }

            // DEDUCT STOCK WHEN AN ORDER IS CONFIRMED
            if (status === "Confirmed" && !order.stockDeducted) {

                if (!order.branchId) {
                    const error = new Error(
                        "This order has no Foodies branch assigned. Stock cannot be deducted."
                    );
                    error.statusCode = 400;
                    throw error;
                }

                const consumptionRecords = [];

                for (const [mealId, quantity] of quantitiesByMeal) {

                    const inventory = await BranchInventory.findOne({
                        branchId: order.branchId,
                        mealId
                    }).session(session);

                    if (!inventory) {
                        const error = new Error(
                            "A meal in this order has no inventory record at the assigned Foodies branch."
                        );
                        error.statusCode = 400;
                        throw error;
                    }

                    if (inventory.stockQuantity < quantity) {
                        const error = new Error(
                            `Insufficient stock for ${mealId}. Available: ${inventory.stockQuantity}, required: ${quantity}.`
                        );
                        error.statusCode = 400;
                        throw error;
                    }

                    const stockBefore = inventory.stockQuantity;
                    const stockAfter = stockBefore - quantity;

                    inventory.stockQuantity = stockAfter;
                    inventory.isAvailable = stockAfter > 0;

                    await inventory.save({ session });

                    consumptionRecords.push({
                        orderId: order._id,
                        branchId: order.branchId,
                        mealId,
                        quantityConsumed: quantity,
                        stockBefore,
                        stockAfter,
                        reason: `Customer order ${order._id}`
                    });
                }

                // RECORD THE STOCK CONSUMPTION
                if (consumptionRecords.length > 0) {
                   await StockConsumption.create(
    consumptionRecords,
    { session, ordered: true }
);
                }

                order.stockDeducted = true;
            }

            // RESTORE STOCK WHEN A CONFIRMED ORDER IS CANCELLED
            if (status === "Cancelled" && order.stockDeducted) {

                for (const [mealId, quantity] of quantitiesByMeal) {

                    const inventory = await BranchInventory.findOne({
                        branchId: order.branchId,
                        mealId
                    }).session(session);

                    if (!inventory) {
                        const error = new Error(
                            "An inventory record is missing. The cancellation could not restore stock."
                        );
                        error.statusCode = 400;
                        throw error;
                    }

                    inventory.stockQuantity += quantity;
                    inventory.isAvailable = inventory.stockQuantity > 0;

                    await inventory.save({ session });
                }


              // RECORD STOCK RESTORATION WITHOUT DELETING CONSUMPTION HISTORY
for (const [mealId, quantity] of quantitiesByMeal) {

 const consumption = await StockConsumption.findOne({
    orderId: order._id,
    mealId,
    $or: [
        { quantityRestored: 0 },
        { quantityRestored: { $exists: false } }
    ]
}).sort({ createdAt: -1 }).session(session);
    if (!consumption) {
        const error = new Error(
            "Stock consumption history is missing. Restoration could not be recorded."
        );
        error.statusCode = 400;
        throw error;
    }

  const restoredInventory = await BranchInventory.findOne({
    branchId: order.branchId,
    mealId
}).session(session);

if (!restoredInventory) {
    throw new Error("Branch inventory not found during stock restoration.");
}

consumption.quantityRestored = quantity;

consumption.stockRestoredBefore =
    restoredInventory.stockQuantity - quantity;

consumption.stockRestoredAfter =
    restoredInventory.stockQuantity;
    consumption.restoredAt = new Date();

    consumption.restorationReason =
        `Stock restored after cancellation of order ${order._id}`;

    await consumption.save({ session });
}

                order.stockDeducted = false;
            }


// SAVE THE NEW ORDER STATUS
const previousStatus = order.status;

order.status = status;

await order.save({ session });

// CREATE CUSTOMER NOTIFICATION WHEN STATUS CHANGES
if (previousStatus !== status && order.userId) {

    const notificationMessages = {
        Pending: {
            title: "Order Received",
            message: "Your Foodies order has been received."
        },
        Confirmed: {
            title: "Order Confirmed",
            message: "Your Foodies order has been confirmed."
        },
        Preparing: {
            title: "Order Being Prepared",
            message: "Your food is now being prepared."
        },
        Delivered: {
            title: "Order Delivered",
            message: "Your Foodies order has been delivered. Enjoy your meal!"
        },
        Cancelled: {
            title: "Order Cancelled",
            message: "Your Foodies order has been cancelled."
        }
    };

    const notification = notificationMessages[status];

    if (notification) {
        await Notification.create(
            [{
                userId: order.userId,
                title: notification.title,
                message: notification.message
            }],
            { session }
        );
    }
}

updatedOrder = order.toObject();

        });


// SEND CUSTOMER ORDER STATUS EMAIL
const orderEmailMessages = {
    Pending: {
        subject: "Foodies Order Received",
        message: "We have received your Foodies order."
    },
    Confirmed: {
        subject: "Foodies Order Confirmed",
        message: "Your Foodies order has been confirmed."
    },
    Preparing: {
        subject: "Foodies Order Being Prepared",
        message: "Your food is now being prepared."
    },
    Delivered: {
        subject: "Foodies Order Delivered",
        message: "Your Foodies order has been delivered. Enjoy your meal!"
    },
    Cancelled: {
        subject: "Foodies Order Cancelled",
        message: "Your Foodies order has been cancelled."
    }
};

const emailDetails = orderEmailMessages[updatedOrder.status];

if (updatedOrder.customerEmail && emailDetails) {
    try {
        await emailTransporter.sendMail({
            from: process.env.EMAIL_USER,
            to: updatedOrder.customerEmail,
            subject: emailDetails.subject,
            text: emailDetails.message,
            html: `
                <h2>Foodies Restaurant</h2>
                <h3>${emailDetails.subject}</h3>
                <p>Hello ${updatedOrder.customerName},</p>
                <p>${emailDetails.message}</p>
                <p><strong>Order ID:</strong> ${updatedOrder._id}</p>
                <p><strong>Total Amount:</strong> ₦${Number(updatedOrder.totalAmount).toLocaleString("en-NG")}</p>
                <p>Thank you for choosing Foodies Restaurant!</p>
            `
        });

        console.log("Order status email sent successfully.");

    } catch (emailError) {
        console.error("Order status email error:", emailError);
    }
}

return res.json({
    success: true,
    message: "Order status updated successfully.",
    order: updatedOrder
});


    } catch (error) {
        console.error("Order status update error:", error);

        if (error.statusCode) {
            return res.status(error.statusCode).json({
                success: false,
                message: error.message
            });
        }

        return next(error);

    } finally {
        if (session) {
            await session.endSession();
        }
    }
});


// ADMIN: DELETE CUSTOMER ORDER
app.delete("/api/admin/orders/:id", requireAdmin, async (req, res, next) => {
    try {
        const orderId = req.params.id;

        if (!mongoose.Types.ObjectId.isValid(orderId)) {
            return res.status(400).json({
                success: false,
                message: "Invalid order ID."
            });
        }

        const order = await Order.findByIdAndDelete(orderId);

        if (!order) {
            return res.status(404).json({
                success: false,
                message: "Order not found."
            });
        }

        return res.json({
            success: true,
            message: "Order deleted successfully."
        });

    } catch (error) {
        console.error("Order deletion error:", error);
        next(error);
    }
});

// ADMIN ACTIVITY
app.get("/api/admin/activity", requireAdmin, async (req, res, next) => {
    try {
        const activities = await Activity.find()
            .sort({ createdAt: -1 })
            .limit(50)
            .lean();

        return res.json({
            total: activities.length,
            activities
        });

    } catch (error) {
        next(error);
    }
});

// Get and search registered users with pagination
app.get("/api/signups", requireAdmin, async (req, res, next) => {
    try {
        const search = String(req.query.search || "")
            .trim()
            .slice(0, 100);

        // Escape special characters in search input
        const safeSearch = search.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

        const filter = {};

// Search by name or email

if (safeSearch) {
    filter.$or = [
        { fullName: { $regex: safeSearch, $options: "i" } },
        { email: { $regex: safeSearch, $options: "i" } }
    ];
}

// Filter by referral source
const referralSource = String(req.query.referralSource || "").trim();

const allowedReferralSources = [
    "social-media",
    "friend",
    "search-engine",
    "news-article",
    "other"
];

if (allowedReferralSources.includes(referralSource)) {
    filter.referralSource = referralSource;
}

        // Pagination settings
        const page = Math.max(1, parseInt(req.query.page, 10) || 1);

        const limit = Math.min(
            100,
            Math.max(1, parseInt(req.query.limit, 10) || 10)
        );

        const skip = (page - 1) * limit;

        // Get users and total matching records
        const [signups, total] = await Promise.all([
            Signup.find(filter)
                .select("fullName email referralSource createdAt")
                .sort({ createdAt: -1 })
                .skip(skip)
                .limit(limit)
                .lean(),

            Signup.countDocuments(filter)
        ]);

        const totalPages = Math.ceil(total / limit);

        return res.json({
            total,
            page,
            limit,
            totalPages,
            signups
        });

    } catch (error) {
        next(error);
    }
});


app.post("/api/signups", async (req, res, next) => {
 const { fullName, email, referralSource, password } = req.body || {};
  const normalizedName = typeof fullName === "string" ? fullName.trim() : "";
  const normalizedEmail = typeof email === "string" ? email.trim().toLowerCase() : "";

  if (
    !normalizedName ||
    normalizedName.length > 100 ||
        typeof password !== "string" ||
    password.length < 8 ||
    password.length > 72 ||
   !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(normalizedEmail) ||
    normalizedEmail.length > 254 ||
    !allowedReferralSources.includes(referralSource)
  ) {
    return res.status(400).json({ error: "Please provide valid signup details." });
  }

 try {
    const hashedPassword = await bcrypt.hash(password, 12);

    const signup = await Signup.create({
      fullName: normalizedName,
      email: normalizedEmail,
      referralSource,
      password: hashedPassword,
    });

    // Record the new registration in the activity log

try {
    await Activity.create({
        action: "user_registered",
        description: `${signup.fullName} registered a new account`,
        userName: signup.fullName,
        userEmail: signup.email
    });
} catch (activityError) {
    console.error("Activity log error:", activityError);
}

    // Create a welcome notification for the new customer
    try {
        await Notification.create({
            userId: signup._id,
            title: "Welcome to Foodies!",
            message: "Your account has been created successfully. We're happy to have you with us."
        });
    } catch (notificationError) {
        console.error("Notification creation error:", notificationError);
    }


   // Automatically log in the customer after registration
req.session.regenerate((error) => {
    if (error) {
        return next(error);
    }

    req.session.userId = signup._id.toString();
    req.session.userName = signup.fullName;
    req.session.userEmail = signup.email;
    req.session.sessionVersion = signup.sessionVersion || 0;

    req.session.save((saveError) => {
        if (saveError) {
            return next(saveError);
        }

        return res.status(201).json({
            message: "Your account has been created successfully!",
            signup: {
                id: signup.id,
                fullName: signup.fullName,
                email: signup.email,
                referralSource: signup.referralSource,
            },
        });
    });
});
  } catch (error) {
    if (error.code === 11000) {
      return res.status(409).json({ error: "This email is already signed up." });
    }

    if (error instanceof mongoose.Error.ValidationError) {
      return res.status(400).json({ error: "Please provide valid signup details." });
    }

    return next(error);
  }
});

// CUSTOMER LOGIN
const userLoginLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 5,
  standardHeaders: true,
  legacyHeaders: false,
});

app.post("/api/user/login", userLoginLimiter, async (req, res, next) => {
  try {
    const { email, password } = req.body;

    if (
      typeof email !== "string" ||
      typeof password !== "string" ||
      !email.trim() ||
      !password
    ) {
      return res.status(400).json({
        message: "Please enter your email and password.",
      });
    }

    const user = await Signup.findOne({
      email: email.trim().toLowerCase(),
    });

    if (!user || !(await bcrypt.compare(password, user.password))) {
      return res.status(401).json({
        message: "Invalid email or password.",
      });
    }

    req.session.regenerate((error) => {
      if (error) return next(error);

      req.session.userId = user._id.toString();
      req.session.userName = user.fullName;
      req.session.userEmail = user.email;
      req.session.sessionVersion = user.sessionVersion || 0;

      req.session.save((saveError) => {
        if (saveError) return next(saveError);

        res.json({
          message: "Login successful!",
          user: {
            fullName: user.fullName,
            email: user.email,
          },
        });
      });
    });
  } catch (error) {
    next(error);
  }
});

 // UPDATE CUSTOMER PROFILE

app.put("/api/user/profile", async (req, res, next) => {
  try {
    if (!req.session.userId) {
      return res.status(401).json({
        message: "Please log in first.",
      });
    }

    // CHECK WHETHER THE LOGIN SESSION IS STILL VALID
    const currentUser = await Signup.findById(req.session.userId)
      .select("sessionVersion");

    if (!currentUser) {
      return res.status(401).json({
        message: "Customer account not found.",
      });
    }

    const currentVersion = currentUser.sessionVersion || 0;
    const loginVersion = req.session.sessionVersion || 0;

    if (currentVersion !== loginVersion) {
      return req.session.destroy(() => {
        res.status(401).json({
          message: "Your session has expired. Please log in again.",
        });
      });
    }

    const { fullName, email } = req.body || {};

    const normalizedName =
      typeof fullName === "string" ? fullName.trim() : "";

    const normalizedEmail =
      typeof email === "string" ? email.trim().toLowerCase() : "";

    if (
      !normalizedName ||
      normalizedName.length > 100 ||
      !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(normalizedEmail) ||
      normalizedEmail.length > 254
    ) {
      return res.status(400).json({
        message: "Please enter a valid name and email address.",
      });
    }

    const existingUser = await Signup.findOne({
      email: normalizedEmail,
      _id: { $ne: req.session.userId },
    });

    if (existingUser) {
      return res.status(409).json({
        message: "This email address is already in use.",
      });
    }

    const user = await Signup.findByIdAndUpdate(
      req.session.userId,
      {
        fullName: normalizedName,
        email: normalizedEmail,
      },
      { new: true, runValidators: true }
    ).select("fullName email");

    if (!user) {
      return res.status(404).json({
        message: "Customer account not found.",
      });
    }

    req.session.userName = user.fullName;
    req.session.userEmail = user.email;

    return res.json({
      message: "Profile updated successfully!",
      user: {
        fullName: user.fullName,
        email: user.email,
      },
    });

  } catch (error) {
    if (error.code === 11000) {
      return res.status(409).json({
        message: "This email address is already in use.",
      });
    }

    next(error);
  }
});

// DELETE CUSTOMER ACCOUNT
app.delete("/api/user/account", async (req, res, next) => {
    try {
        if (!req.session.userId) {
            return res.status(401).json({
                message: "Please log in first."
            });
        }

        // VERIFY CUSTOMER SESSION
        const user = await Signup.findById(req.session.userId);

        if (!user) {
            return res.status(404).json({
                message: "Customer account not found."
            });
        }

        if (
            (user.sessionVersion || 0) !==
            (req.session.sessionVersion || 0)
        ) {
            return req.session.destroy(() => {
                res.clearCookie("foodies.sid", { path: "/" });
                res.status(401).json({
                    message: "Your session has expired. Please log in again."
                });
            });
        }

        // VERIFY CURRENT PASSWORD
        const { password } = req.body || {};

        if (typeof password !== "string" || !password) {
            return res.status(400).json({
                message: "Please enter your current password."
            });
        }

        const passwordMatches = await bcrypt.compare(
            password,
            user.password
        );

        if (!passwordMatches) {
            return res.status(400).json({
                message: "Your current password is incorrect."
            });
        }

        // PREVENT DELETION WHILE ORDERS ARE IN PROGRESS
        const activeOrder = await Order.exists({
            userId: user._id,
            status: {
                $in: ["Pending", "Confirmed", "Preparing"]
            }
        });

        if (activeOrder) {
            return res.status(400).json({
                message: "You cannot delete your account while you have pending or ongoing orders. Please wait until they are delivered or cancelled."
            });
        }

        // KEEP ORDER HISTORY BUT DISCONNECT IT FROM THE ACCOUNT
        await Order.updateMany(
            { userId: user._id },
            { $unset: { userId: "" } }
        );

        // DELETE CUSTOMER NOTIFICATIONS
        await Notification.deleteMany({
            userId: user._id
        });

        // DELETE PROFILE PICTURE FILE
        if (
            user.profilePicture &&
            user.profilePicture.startsWith("/Assets/profile-pictures/")
        ) {
            const filename = path.basename(user.profilePicture);
            const picturePath = path.join(
                __dirname,
                "Assets",
                "profile-pictures",
                filename
            );

            try {
                await fs.promises.unlink(picturePath);
            } catch (fileError) {
                if (fileError.code !== "ENOENT") {
                    console.error("Profile picture deletion error:", fileError);
                }
            }
        }

        // DELETE CUSTOMER ACCOUNT
        await Signup.findByIdAndDelete(user._id);

        // LOG OUT CUSTOMER
        req.session.destroy((error) => {
            if (error) {
                console.error("Customer session destruction error:", error);
            }

            res.clearCookie("foodies.sid", { path: "/" });

            return res.json({
                success: true,
                message: "Your account has been deleted successfully."
            });
        });

    } catch (error) {
        next(error);
    }
});

// CHANGE CUSTOMER PASSWORD

app.put("/api/user/change-password", async (req, res, next) => {
    try {
        if (!req.session.userId) {
            return res.status(401).json({
                message: "Please log in first.",
            });
        }

        const { currentPassword, newPassword, confirmPassword } = req.body || {};

        if (!currentPassword || !newPassword || !confirmPassword) {
            return res.status(400).json({
                message: "Please fill in all password fields.",
            });
        }

        if (newPassword.length < 8 || newPassword.length > 72) {
            return res.status(400).json({
                message: "Your new password must be between 8 and 72 characters.",
            });
        }

        if (newPassword !== confirmPassword) {
            return res.status(400).json({
                message: "Your new passwords do not match.",
            });
        }

        if (currentPassword === newPassword) {
            return res.status(400).json({
                message: "Your new password must be different from your current password.",
            });
        }

        const user = await Signup.findById(req.session.userId);

        if (!user) {
            return res.status(404).json({
                message: "Customer account not found.",
            });
        }

        // CHECK SESSION VERSION
        const currentVersion = user.sessionVersion || 0;
        const loginVersion = req.session.sessionVersion || 0;

        if (currentVersion !== loginVersion) {
            return req.session.destroy(() => {
                res.status(401).json({
                    message: "Your session has expired. Please log in again.",
                });
            });
        }

        const passwordMatches = await bcrypt.compare(
            currentPassword,
            user.password
        );

        if (!passwordMatches) {
            return res.status(400).json({
                message: "Your current password is incorrect.",
            });
        }

        user.password = await bcrypt.hash(newPassword, 12);
        user.sessionVersion = currentVersion + 1;

        await user.save();

        // Keep this device logged in with the new version
        req.session.sessionVersion = user.sessionVersion;

        req.session.save((saveError) => {
            if (saveError) {
                return next(saveError);
            }

            return res.json({
                message: "Password changed successfully!",
            });
        });

    } catch (error) {
        next(error);
    }
});

// CUSTOMER LOGOUT
app.post("/api/user/logout", async (req, res, next) => {
  try {
    if (!req.session.userId) {
      return res.status(401).json({
        message: "You are not logged in.",
      });
    }

    const user = await Signup.findById(req.session.userId)
      .select("sessionVersion");

    if (
      !user ||
      (user.sessionVersion || 0) !== (req.session.sessionVersion || 0)
    ) {
      return req.session.destroy((error) => {
        if (error) return next(error);

        res.clearCookie("foodies.sid", {
          path: "/",
          httpOnly: true,
          sameSite: "strict",
          secure: process.env.NODE_ENV === "production",
        });

        return res.status(401).json({
          message: "Your session has expired. Please log in again.",
        });
      });
    }

    req.session.destroy((error) => {
      if (error) return next(error);

      res.clearCookie("foodies.sid", {
        path: "/",
        httpOnly: true,
        sameSite: "strict",
        secure: process.env.NODE_ENV === "production",
      });

      return res.json({
        message: "You have logged out successfully.",
      });
    });

  } catch (error) {
    next(error);
  }
});

app.use("/css", express.static(path.join(__dirname, "css")));
app.use("/js", express.static(path.join(__dirname, "js")));
app.use("/Assets", express.static(path.join(__dirname, "Assets")));
app.use(express.static(__dirname));
// Serve dashboard and website CSS files
app.get("/style.css", (req, res) => {
    res.sendFile(path.join(__dirname, "style.css"));
});

app.get("/admin.css", (req, res) => {
    res.sendFile(path.join(__dirname, "admin.css"));
});

app.get("/manifest.webmanifest", (req, res) => {
 res.sendFile(path.join(__dirname, "index.html"));
});

// Admin dashboard route
app.get("/admin", (req, res) => {
    const page = req.session?.isAdmin
        ? "admin.html"
        : "admin-login.html";

    res.sendFile(path.join(__dirname, page));
});

app.get("/", (req, res) => {
  res.sendFile(path.join(__dirname, "index.html"));
});

// SIGNUP PAGE
app.get("/signup", (req, res) => {
    res.sendFile(path.join(__dirname, "signup.html"));
});

// Serve Recipes page
app.get("/recipes", (req, res) => {
    res.sendFile(path.join(__dirname, "recipes.html"));
});

// Serve User Login page
app.get("/user-login", (req, res) => {
    res.sendFile(path.join(__dirname, "user-login.html"));
});

// FORGOT PASSWORD PAGE
app.get("/forgot-password", (req, res) => {
    console.log("FORGOT PASSWORD ROUTE REACHED");
    res.sendFile(path.join(__dirname, "forgot-password.html"));
});

// LIMIT PASSWORD RESET REQUESTS
const passwordResetRequestLimiter = rateLimit({
    windowMs: 15 * 60 * 1000,
    limit: 3,
    standardHeaders: true,
    legacyHeaders: false,
    message: {
        message: "Too many password reset requests. Please try again in 15 minutes."
    }
});

// REQUEST PASSWORD RESET
app.post(
    "/api/user/forgot-password",
    passwordResetRequestLimiter,
    async (req, res) => {
    try {
        const email = req.body.email?.trim().toLowerCase();

        if (!email) {
            return res.status(400).json({
                message: "Please enter your email address."
            });
        }

        const user = await Signup.findOne({ email });

        // Use the same response whether the account exists or not.
        const message =
            "If an account exists with that email, a password reset link will be sent.";

        if (!user) {
            return res.json({ message });
        }

        // Remove previous reset tokens for this user.
        await PasswordReset.deleteMany({ userId: user._id });

        // Generate a secure random token.
        const resetToken = crypto.randomBytes(32).toString("hex");

        // Store only the hashed token in MongoDB.
        const tokenHash = crypto
            .createHash("sha256")
            .update(resetToken)
            .digest("hex");

        await PasswordReset.create({
            userId: user._id,
            tokenHash,
            expiresAt: new Date(Date.now() + 15 * 60 * 1000)
        });

        const resetLink =
            `${process.env.APP_BASE_URL}/reset-password?token=${resetToken}`;

        try {
            await emailTransporter.sendMail({
                from: process.env.EMAIL_USER,
                to: user.email,
                subject: "Foodies Password Reset",
                text: `You requested a password reset. Open this link within 15 minutes: ${resetLink}`,
                html: `
                    <h2>Foodies Password Reset</h2>
                    <p>You requested to reset your password.</p>
                    <p>This link expires in 15 minutes.</p>
                    <a href="${resetLink}">Reset My Password</a>
                    <p>If you did not request this, you can ignore this email.</p>
                `
            });
        } catch (emailError) {
            await PasswordReset.deleteMany({ userId: user._id });
            throw emailError;
        }

        return res.json({ message });

    } catch (error) {
        console.error("Password reset request error:", error);

        return res.status(500).json({
            message: "Unable to process your request right now. Please try again later."
        });
    }
});

 // COMPLETE PASSWORD RESET
app.post("/api/user/reset-password", async (req, res) => {
    try {
        const { token, newPassword, confirmPassword } = req.body;

        if (!token || !newPassword || !confirmPassword) {
            return res.status(400).json({
                message: "Please complete all fields."
            });
        }

        if (newPassword.length < 8 || newPassword.length > 72) {
            return res.status(400).json({
                message: "Password must be between 8 and 72 characters."
            });
        }

        if (newPassword !== confirmPassword) {
            return res.status(400).json({
                message: "Passwords do not match."
            });
        }

        // Hash the token to find its stored version.
        const tokenHash = crypto
            .createHash("sha256")
            .update(token)
            .digest("hex");

        const resetRecord = await PasswordReset.findOne({
            tokenHash,
            expiresAt: { $gt: new Date() }
        });

        if (!resetRecord) {
            return res.status(400).json({
                message: "This reset link is invalid or has expired. Please request another."
            });
        }

        const user = await Signup.findById(resetRecord.userId);

        if (!user) {
            await PasswordReset.deleteOne({ _id: resetRecord._id });

            return res.status(400).json({
                message: "This reset link is invalid or has expired."
            });
        }

        // Hash and save the new password.
        user.password = await bcrypt.hash(newPassword, 12);
        await user.save();

        // Make the reset link unusable after a successful reset.
        await PasswordReset.deleteMany({ userId: user._id });

        return res.json({
            message: "Your password has been reset successfully. You can now log in."
        });

    } catch (error) {
        console.error("Complete password reset error:", error);

        return res.status(500).json({
            message: "Unable to reset your password right now. Please try again."
        });
    }
});

// RESET PASSWORD PAGE
app.get("/reset-password", (req, res) => {
    res.sendFile(path.join(__dirname, "reset-password.html"));
});

// Serve Customer Dashboard
app.get("/dashboard", async (req, res, next) => {
  try {
    if (!req.session.userId) {
      return res.redirect("/user-login");
    }

    const user = await Signup.findById(req.session.userId);

    if (!user) {
      return req.session.destroy(() => {
        res.redirect("/user-login");
      });
    }

    const currentVersion = user.sessionVersion || 0;
    const loginVersion = req.session.sessionVersion || 0;

    if (currentVersion !== loginVersion) {
      return req.session.destroy(() => {
        res.redirect("/user-login");
      });
    }

    res.sendFile(path.join(__dirname, "dashboard.html"));
  } catch (error) {
    next(error);
  }
});

// Get Logged-in Customer Details
app.get("/api/user/me", async (req, res) => {
  try {
    if (!req.session.userId) {
      return res.status(401).json({
        message: "Please log in first.",
      });
    }

   const user = await Signup.findById(req.session.userId)
    .select("fullName email sessionVersion profilePicture");

    if (!user) {
      return req.session.destroy(() => {
        res.status(401).json({
          message: "Customer account not found.",
        });
      });
    }

    const currentVersion = user.sessionVersion || 0;
    const loginVersion = req.session.sessionVersion || 0;

    if (currentVersion !== loginVersion) {
      return req.session.destroy(() => {
        res.status(401).json({
          message: "Your session has expired. Please log in again.",
        });
      });
    }

   res.json({
    user: {
        fullName: user.fullName,
        email: user.email,
        profilePicture: user.profilePicture || "",
    },
});

  } catch (error) {
    res.status(500).json({
      message: "Unable to load customer details.",
    });
  }
});


// UPDATE CUSTOMER PROFILE
app.put("/api/user/profile", async (req, res) => {
    try {
        if (!req.session.userId) {
            return res.status(401).json({
                success: false,
                message: "Please log in first."
            });
        }

        const { fullName, email } = req.body || {};

        if (
            typeof fullName !== "string" ||
            typeof email !== "string"
        ) {
            return res.status(400).json({
                success: false,
                message: "Please provide a valid name and email."
            });
        }

        const cleanName = fullName.trim();
        const cleanEmail = email.trim().toLowerCase();

        if (!cleanName || cleanName.length > 100) {
            return res.status(400).json({
                success: false,
                message: "Full name must be between 1 and 100 characters."
            });
        }

        const emailPattern = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

        if (!emailPattern.test(cleanEmail) || cleanEmail.length > 254) {
            return res.status(400).json({
                success: false,
                message: "Please provide a valid email address."
            });
        }

        const user = await Signup.findById(req.session.userId);

        if (!user) {
            return res.status(404).json({
                success: false,
                message: "Customer account not found."
            });
        }

        // Check whether another customer already uses this email
        const existingUser = await Signup.findOne({
            email: cleanEmail,
            _id: { $ne: user._id }
        });

        if (existingUser) {
            return res.status(409).json({
                success: false,
                message: "This email address is already registered."
            });
        }

        user.fullName = cleanName;
        user.email = cleanEmail;

        await user.save();

        // Update the current customer session
        req.session.userName = user.fullName;
        req.session.userEmail = user.email;

        return res.json({
            success: true,
            message: "Your profile has been updated successfully.",
            user: {
                fullName: user.fullName,
                email: user.email
            }
        });

    } catch (error) {
        console.error("Customer profile update error:", error);

        return res.status(500).json({
            success: false,
            message: "Unable to update your profile."
        });
    }
});

// CUSTOMER PROFILE PICTURE UPLOAD

app.post(
    "/api/user/profile-picture",
    requireUser,
    uploadProfilePicture.single("profilePicture"),
    async (req, res) => {
        try {
            if (!req.file) {
                return res.status(400).json({
                    success: false,
                    message: "Please select a profile picture."
                });
            }

            const user = await Signup.findById(req.session.userId);

            if (!user) {
                return res.status(404).json({
                    success: false,
                    message: "Customer account not found."
                });
            }

            // Keep the customer's previous picture path
            const oldProfilePicture = user.profilePicture;

            // Save the new profile picture path
            user.profilePicture =
                `/Assets/profile-pictures/${req.file.filename}`;

            await user.save();

            // Delete the previous picture after saving the new one
            if (
                oldProfilePicture &&
                oldProfilePicture.startsWith("/Assets/profile-pictures/")
            ) {
                const oldFilename = path.basename(oldProfilePicture);

                const oldPicturePath = path.join(
                    __dirname,
                    "Assets",
                    "profile-pictures",
                    oldFilename
                );

                try {
                    await fs.promises.unlink(oldPicturePath);
                } catch (deleteError) {
                    if (deleteError.code !== "ENOENT") {
                        console.error(
                            "Old profile picture deletion error:",
                            deleteError
                        );
                    }
                }
            }

            return res.json({
                success: true,
                message: "Profile picture updated successfully.",
                profilePicture: user.profilePicture
            });

        } catch (error) {
            console.error("Profile picture upload error:", error);

            return res.status(500).json({
                success: false,
                message: "Unable to upload your profile picture."
            });
        }
    }
);

// GET CUSTOMER NOTIFICATIONS
app.get("/api/user/notifications", async (req, res) => {
    try {
        if (!req.session.userId) {
            return res.status(401).json({
                message: "Please log in first."
            });
        }

        const user = await Signup.findById(req.session.userId)
    .select("fullName email sessionVersion profilePicture");
        if (!user) {
            return req.session.destroy(() => {
                res.status(401).json({
                    message: "Customer account not found."
                });
            });
        }

        const currentVersion = user.sessionVersion || 0;
        const loginVersion = req.session.sessionVersion || 0;

        if (currentVersion !== loginVersion) {
            return req.session.destroy(() => {
                res.status(401).json({
                    message: "Your session has expired. Please log in again."
                });
            });
        }

        const notifications = await Notification.find({
            userId: user._id
        }).sort({ createdAt: -1 });

        res.json({ notifications });

    } catch (error) {
        console.error("Customer notifications error:", error);

        res.status(500).json({
            message: "Unable to load notifications."
        });
    }
});

// GET CUSTOMER ORDERS
app.get("/api/user/orders", async (req, res) => {
    try {
        if (!req.session.userId) {
            return res.status(401).json({
                message: "Please log in first."
            });
        }

        const user = await Signup.findById(req.session.userId)
            .select("sessionVersion");

        if (
            !user ||
            user.sessionVersion !== req.session.sessionVersion
        ) {
            return res.status(401).json({
                message: "Your session is invalid. Please log in again."
            });
        }

        const orders = await Order.find({
            userId: user._id
        }).sort({ createdAt: -1 });

        res.json({
            orders
        });

    } catch (error) {
        console.error("Customer orders error:", error);

        res.status(500).json({
            message: "Unable to load your orders."
        });
    }
});

// MARK CUSTOMER NOTIFICATION AS READ
app.patch("/api/user/notifications/:id/read", async (req, res) => {
    try {
        if (!req.session.userId) {
            return res.status(401).json({
                message: "Please log in first."
            });
        }

        const user = await Signup.findById(req.session.userId)
            .select("sessionVersion");

        if (!user) {
            return res.status(401).json({
                message: "Customer account not found."
            });
        }

        const currentVersion = user.sessionVersion || 0;
        const loginVersion = req.session.sessionVersion || 0;

        if (currentVersion !== loginVersion) {
            return req.session.destroy(() => {
                res.status(401).json({
                    message: "Your session has expired. Please log in again."
                });
            });
        }

        const notification = await Notification.findOneAndUpdate(
            {
                _id: req.params.id,
                userId: user._id
            },
            {
                isRead: true
            },
            {
                new: true,
                runValidators: true
            }
        );

        if (!notification) {
            return res.status(404).json({
                message: "Notification not found."
            });
        }

        res.json({
            message: "Notification marked as read.",
            notification
        });

    } catch (error) {
        console.error("Mark notification as read error:", error);

        res.status(500).json({
            message: "Unable to update notification."
        });
    }
});
// Mark all customer notifications as read
app.patch("/api/user/notifications/read-all", async (req, res) => {
    try {
        if (!req.session.userId) {
            return res.status(401).json({
                message: "Please log in first."
            });
        }

        const user = await Signup.findById(req.session.userId)
            .select("sessionVersion");

        if (
            !user ||
            user.sessionVersion !== req.session.sessionVersion
        ) {
            return res.status(401).json({
                message: "Your session is invalid. Please log in again."
            });
        }

        await Notification.updateMany(
            {
                userId: user._id,
                isRead: false
            },
            {
                $set: { isRead: true }
            }
        );

        res.json({
            message: "All notifications marked as read."
        });

    } catch (error) {
        console.error("Mark all notifications as read error:", error);

        res.status(500).json({
            message: "Unable to mark all notifications as read."
        });
    }
});

// Delete a customer notification
app.delete("/api/user/notifications/:id", async (req, res) => {
    try {
        if (!req.session.userId) {
            return res.status(401).json({
                message: "Please log in first."
            });
        }

        const user = await Signup.findById(req.session.userId)
            .select("sessionVersion");

        if (
            !user ||
            user.sessionVersion !== req.session.sessionVersion
        ) {
            return res.status(401).json({
                message: "Your session is invalid. Please log in again."
            });
        }

        const deletedNotification = await Notification.findOneAndDelete({
            _id: req.params.id,
            userId: user._id
        });

        if (!deletedNotification) {
            return res.status(404).json({
                message: "Notification not found."
            });
        }

        res.json({
            message: "Notification deleted successfully."
        });

    } catch (error) {
        console.error("Delete notification error:", error);

        res.status(500).json({
            message: "Unable to delete notification."
        });
    }
});

app.get("/japanese-gyozas", (req, res) => {
    res.sendFile(path.join(__dirname, "japanese-gyozas.html"));
});

app.get("/healthy-meal", (req, res) => {
    res.sendFile(path.join(__dirname, "healthy-meal.html"));
});

// Serve About Foodies page
app.get("/about", (req, res) => {
    res.sendFile(path.join(__dirname, "about.html"));
});

// Serve For Business page
app.get("/business", (req, res) => {
    res.sendFile(path.join(__dirname, "business.html"));
});

// Serve Cooking Partners page
app.get("/partners", (req, res) => {
    res.sendFile(path.join(__dirname, "partners.html"));
});

// Serve Careers page
app.get("/careers", (req, res) => {
    res.sendFile(path.join(__dirname, "careers.html"));
});

// Serve Recipe Directory page
app.get("/recipe-directory", (req, res) => {
    res.sendFile(path.join(__dirname, "recipe-directory.html"));
});

// Serve Help Center page
app.get("/help", (req, res) => {
    res.sendFile(path.join(__dirname, "help.html"));
});

// Serve Privacy & Terms page
app.get("/privacy-terms", (req, res) => {
    res.sendFile(path.join(__dirname, "privacy-terms.html"));
});

// 404 handler
app.use((req, res) => {
  res.status(404).json({
    error: "Not found."
  });
});

app.use((error, req, res, next) => {
  if (res.headersSent) {
    return next(error);
  }

  if (error instanceof SyntaxError && error.status === 400 && "body" in error) {
    return res.status(400).json({
      error: "Request body must be valid JSON."
    });
  }

  console.error(error);

  return res.status(500).json({
    error: "An unexpected server error occurred."
  });
});

async function start() {
  if (!process.env.MONGODB_URI) {
    throw new Error("MONGODB_URI is required. Copy .env.example to .env and configure it.");
  }

  await mongoose.connect(process.env.MONGODB_URI);

console.log("Connected database:", mongoose.connection.name);
console.log("MongoDB host:", mongoose.connection.host);

await seedInitialMeals();
await seedInitialBranch();

return app.listen(port, "0.0.0.0", () => {
    console.log(`Foodies server listening on port ${port}`);
});

}

start().catch((error) => {
  console.error("Could not start the Foodies server:", error.message);
  process.exitCode = 1;
});
