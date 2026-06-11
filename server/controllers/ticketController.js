const Ticket = require("../models/Ticket");


// CREATE TICKET
exports.createTicket = async (req, res) => {
  try {
    const totalTickets = await Ticket.countDocuments();
    const ticketId = `TKT-${1001 + totalTickets}`;

    const ticket = await Ticket.create({
      ...req.body,
      ticketId
    });

    res.status(201).json(ticket);
  } catch (error) {
    console.error("Error creating ticket:", error.message);
    res.status(500).json({
      message: error.message
    });
  }
};



// GET ALL TICKETS
exports.getTickets = async (req, res) => {
  try {
    const tickets = await Ticket.find().sort({
      createdAt: -1
    });

    res.json(tickets);
  } catch (error) {
    res.status(500).json({
      message: error.message
    });
  }
};


// GET SINGLE TICKET
exports.getTicketById = async (req, res) => {
  try {
    const ticket = await Ticket.findById(req.params.id);

    if (!ticket) {
      return res.status(404).json({ message: "Ticket not found" });
    }

    res.json(ticket);
  } catch (error) {
    res.status(500).json({
      message: error.message
    });
  }
};


// UPDATE TICKET
exports.updateTicket = async (req, res) => {
  try {
    const ticket = await Ticket.findByIdAndUpdate(
      req.params.id,
      req.body,
      {
        new: true
      }
    );

    res.json(ticket);
  } catch (error) {
    res.status(500).json({
      message: error.message
    });
  }
};


// DELETE TICKET
exports.deleteTicket = async (req, res) => {
  try {
    await Ticket.findByIdAndDelete(req.params.id);

    res.json({
      message: "Ticket Deleted"
    });
  } catch (error) {
    res.status(500).json({
      message: error.message
    });
  }
};


// ADD COMMENT
exports.addComment = async (req, res) => {
  try {
    const { user, userType, text } = req.body;
    
    const ticket = await Ticket.findByIdAndUpdate(
      req.params.id,
      {
        $push: {
          comments: { user, userType, text }
        }
      },
      { new: true }
    );

    res.status(201).json(ticket);
  } catch (error) {
    res.status(500).json({
      message: error.message
    });
  }
};