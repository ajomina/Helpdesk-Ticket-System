const mongoose = require('mongoose');
require('dotenv').config();

mongoose.connect(process.env.MONGO_URI).then(async () => {
  const count = await mongoose.connection.db.collection('tickets').countDocuments();
  const tickets = await mongoose.connection.db.collection('tickets').find({}).toArray();
  console.log('Total tickets in MongoDB:', count);
  console.log('\nTicket IDs and Titles:');
  tickets.forEach((t, i) => {
    console.log((i+1) + '. ' + t.ticketId + ' - ' + t.title + ' (' + t.status + ')');
  });
  mongoose.connection.close();
}).catch(err => console.log('Error:', err.message));
