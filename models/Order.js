
const mongoose = require("mongoose");

const orderSchema = new mongoose.Schema(
  {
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

    deliveryAddress: {
      type: String,
      required: true,
      trim: true,
      maxlength: 500
    },

    items: [
      {
        meal: {
          type: mongoose.Schema.Types.ObjectId,
          ref: "Meal",
          required: true
        },

        mealName: {
          type: String,
          required: true
        },

        quantity: {
          type: Number,
          required: true,
          min: 1
        },

        priceNGN: {
          type: Number,
          required: true,
          min: 0
        }
      }
    ],

    totalNGN: {
      type: Number,
      required: true,
      min: 0
    },

    orderStatus: {
      type: String,
      enum: ["pending", "confirmed", "preparing", "out-for-delivery", "delivered", "cancelled"],
      default: "pending"
    },

    paymentStatus: {
      type: String,
      enum: ["unpaid", "paid", "failed", "refunded"],
      default: "unpaid"
    }
  },
  {
    timestamps: true
  }
);

module.exports = mongoose.model("Order", orderSchema);
