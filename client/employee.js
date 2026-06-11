const API = "http://localhost:5000/api/tickets";
let allTickets = [];

// Load tickets on page load
window.addEventListener('load', loadTickets);

document.getElementById("ticketSearch")?.addEventListener("input", applyFilters);
document.getElementById("ticketStatusFilter")?.addEventListener("change", applyFilters);
document.getElementById("ticketPriorityFilter")?.addEventListener("change", applyFilters);

// LOAD AND DISPLAY TICKETS
async function loadTickets() {
  try {
    const response = await fetch(API);
    const tickets = await response.json();
    allTickets = tickets;
    displayTickets(tickets);
  } catch (error) {
    console.error("Error loading tickets:", error);
  }
}

function getFilteredTickets() {
  const search = (document.getElementById("ticketSearch")?.value || "").toLowerCase().trim();
  const status = document.getElementById("ticketStatusFilter")?.value || "";
  const priority = document.getElementById("ticketPriorityFilter")?.value || "";

  return allTickets.filter((ticket) => {
    const matchesSearch = !search ||
      ticket.ticketId?.toLowerCase().includes(search) ||
      ticket.title?.toLowerCase().includes(search) ||
      ticket.description?.toLowerCase().includes(search) ||
      ticket.adminNote?.toLowerCase().includes(search);

    const matchesStatus = !status || ticket.status === status;
    const matchesPriority = !priority || ticket.priority === priority;

    return matchesSearch && matchesStatus && matchesPriority;
  });
}

function applyFilters() {
  displayTickets(getFilteredTickets());
}

function getCategoryClass(category) {
  return (category || "").toLowerCase().replace(/\s+/g, "-");
}

// DISPLAY TICKETS
function displayTickets(tickets) {
  const ticketsDiv = document.getElementById("tickets");
  ticketsDiv.innerHTML = "";

  if (tickets.length === 0) {
    ticketsDiv.innerHTML = "<p class='empty-state'>No tickets yet. Create one to get started!</p>";
    return;
  }

  tickets.forEach(ticket => {
    const statusClass = ticket.status === "Resolved" ? "resolved" : 
                       ticket.status === "In Progress" ? "in-progress" : "open";
    
    const priorityClass = ticket.priority.toLowerCase();
    const categoryClass = getCategoryClass(ticket.category);
    
    const ticketDiv = document.createElement("div");
    ticketDiv.className = "ticket-card";
    ticketDiv.innerHTML = `
      <div class="ticket-card-top">
        <div>
          <h3 class="ticket-title">${ticket.title}</h3>
          <p class="ticket-id">${ticket.ticketId}</p>
        </div>
        <span class="ticket-pill status-badge ${statusClass}">${ticket.status}</span>
      </div>
      
      <p class="ticket-description">${ticket.description}</p>
      
      <div class="ticket-footer">
        <span class="ticket-pill priority-badge ${priorityClass}">${ticket.priority}</span>
        <span class="ticket-pill category-badge ${categoryClass}">${ticket.category}</span>
        <span class="ticket-pill date-badge">${new Date(ticket.createdAt).toLocaleDateString()}</span>
      </div>
      
      ${ticket.adminNote ? `<div class="admin-note"><strong>Admin Note:</strong> ${ticket.adminNote}</div>` : ""}
    `;
    
    ticketsDiv.appendChild(ticketDiv);
  });
}

// CREATE TICKET
document.getElementById("ticketForm").addEventListener("submit", async (e) => {
  e.preventDefault();

  const newTicket = {
    title: document.getElementById("title").value,
    description: document.getElementById("description").value,
    createdBy: document.getElementById("createdBy").value,
    priority: document.getElementById("priority").value,
    category: document.getElementById("category").value
  };

  // Validate selections
  if (!newTicket.priority || !newTicket.category) {
    alert("Please select priority and category");
    return;
  }

  try {
    await fetch(API, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(newTicket)
    });

    document.getElementById("ticketForm").reset();
    loadTickets();
    alert("Ticket created successfully!");
  } catch (error) {
    console.error("Error creating ticket:", error);
    alert("Error creating ticket");
  }
});