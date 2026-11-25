require("dotenv").config();

const express = require("express");
const mongoose = require("mongoose");
const path = require("path");

const session = require("express-session");
const MongoStore = require("connect-mongo").default;
const bcrypt = require("bcryptjs");
const { rateLimit } = require("express-rate-limit");

const app = express();
const port = Number(process.env.PORT) || 3000;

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
    referralSource: {
      type: String,
      required: true,
      enum: allowedReferralSources,
    },
  },
  { timestamps: true }
);

const Signup = mongoose.model("Signup", signupSchema);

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


app.disable("x-powered-by");

// Parse incoming form and JSON data
app.use(express.json());
app.use(express.urlencoded({ extended: false }));

// Validate session secret

if (!process.env.SESSION_SECRET || process.env.SESSION_SECRET.length < 32) {
    throw new Error("SESSION_SECRET must be at least 32 characters long.");
}

// Admin session configuration
app.use(session({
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
}));

// Protect admin routes
function requireAdmin(req, res, next) {
  if (req.session && req.session.isAdmin) {
    return next();
  }

  return res.status(401).json({
    error: "Please log in as an administrator.",
  });
}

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

// Admin logout
app.post("/api/admin/logout", requireAdmin, (req, res, next) => {
  req.session.destroy((error) => {
    if (error) return next(error);

    res.clearCookie("foodies.sid", {
      httpOnly: true,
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

// Admin Activity Log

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
  const { fullName, email, referralSource } = req.body || {};
  const normalizedName = typeof fullName === "string" ? fullName.trim() : "";
  const normalizedEmail = typeof email === "string" ? email.trim().toLowerCase() : "";

  if (
    !normalizedName ||
    normalizedName.length > 100 ||
   ! /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(normalizedEmail) ||
    normalizedEmail.length > 254 ||
    !allowedReferralSources.includes(referralSource)
  ) {
    return res.status(400).json({ error: "Please provide valid signup details." });
  }

  try {
    const signup = await Signup.create({
      fullName: normalizedName,
      email: normalizedEmail,
      referralSource,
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

    return res.status(201).json({
      message: "Thanks for signing up!",
      signup: {
        id: signup.id,
        fullName: signup.fullName,
        email: signup.email,
        referralSource: signup.referralSource,
      },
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

app.use("/css", express.static(path.join(__dirname, "css")));
app.use("/js", express.static(path.join(__dirname, "js")));
app.use("/Assets", express.static(path.join(__dirname, "Assets")));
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
    : "login.html";

  res.sendFile(path.join(__dirname, page));
});

app.get("/", (req, res) => {
  res.sendFile(path.join(__dirname, "index.html"));
});

// 404 handler
app.use((req, res) => {
  res.status(404).json({
    error: "Not found."
  });
});

app.use((error, req, res, next) => {
  if (error instanceof SyntaxError && error.status === 400 && "body" in error) {
    return res.status(400).json({ error: "Request body must be valid JSON." });
  }

  console.error(error);
  return res.status(500).json({ error: "An unexpected server error occurred." });
});

async function start() {
  if (!process.env.MONGODB_URI) {
    throw new Error("MONGODB_URI is required. Copy .env.example to .env and configure it.");
  }

  await mongoose.connect(process.env.MONGODB_URI);
   console.log("Connected database:", mongoose.connection.name);
   console.log("MongoDB host:", mongoose.connection.host);
  return app.listen(port, () => {
   console.log(`Foodies server listening on http://localhost:${port}`);
  });
}

start().catch((error) => {
  console.error("Could not start the Foodies server:", error.message);
  process.exitCode = 1;
});
