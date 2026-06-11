const mongoose = require("mongoose");

const commentSchema = new mongoose.Schema(
  {
    user: String,
    userType: { type: String, enum: ["Admin", "Employee"], default: "Employee" },
    text: String
  },
  { timestamps: true }
);

const ticketSchema = new mongoose.Schema(
  {
    ticketId: {
      type: String,
      unique: true,
      sparse: true
    },
    title: {
      type: String,
      required: true
    },

    description: {
      type: String,
      required: true
    },

    priority: {
      type: String,
      enum: ["Low", "Medium", "High", "Critical"],
      default: "Low"
    },

    status: {
      type: String,
      enum: ["Open", "In Progress", "Resolved"],
      default: "Open"
    },

    category: {
      type: String,
      enum: ["Hardware", "Software", "Network", "Security"],
      default: "Software"
    },

    createdBy: {
      type: String,
      required: true
    },

    adminNote: {
      type: String,
      default: ""
    },

    comments: [commentSchema],

    assignedTo: {
      type: String,
      default: null
    },

    tags: [String],

    activityLog: [{
      action: String,
      timestamp: { type: Date, default: Date.now }
    }]
  },
  {
    timestamps: true
  }
);

module.exports = mongoose.model("Ticket", ticketSchema);