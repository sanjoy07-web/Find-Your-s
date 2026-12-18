const { dbAsync } = require('../db/database');

// In-memory simulation intervals by orderId
const activeSimulations = new Map();

function setupLocationSocket(io) {
  io.on('connection', (socket) => {
    // Join order tracking room
    socket.on('join_order_room', async ({ orderId }) => {
      if (!orderId) return;
      const room = `order_${orderId}`;
      socket.join(room);

      // Send latest coordinates on join
      try {
        const locations = await dbAsync.all(
          'SELECT user_type, latitude, longitude, updated_at FROM live_locations WHERE order_id = ? ORDER BY updated_at DESC',
          [orderId]
        );
        const order = await dbAsync.get(
          'SELECT order_status, share_location_consent, address_id FROM orders WHERE id = ?',
          [orderId]
        );

        socket.emit('initial_locations', {
          locations,
          orderStatus: order ? order.order_status : null,
          consent: order ? !!order.share_location_consent : false
        });
      } catch (err) {
        console.error('Error fetching initial locations:', err);
      }
    });

    // Handle real-time location updates (from GPS or simulated)
    socket.on('update_location', async (data) => {
      try {
        const { orderId, userType, latitude, longitude } = data;
        if (!orderId || !userType || latitude === undefined || longitude === undefined) return;

        const order = await dbAsync.get(
          'SELECT order_status, share_location_consent FROM orders WHERE id = ?',
          [orderId]
        );

        if (!order) return;

        // Requirement: Location sharing is active ONLY while order status is "Out for Delivery"
        if (order.order_status !== 'Out for Delivery') {
          socket.emit('location_error', {
            message: `Location sharing is inactive because order status is "${order.order_status}".`
          });
          return;
        }

        // If customer is updating, ensure consent was given
        if (userType === 'customer' && !order.share_location_consent) {
          socket.emit('location_error', {
            message: 'Customer declined live location sharing for this order.'
          });
          return;
        }

        // Persist to live_locations table
        await dbAsync.run(`
          INSERT INTO live_locations (order_id, user_type, latitude, longitude, updated_at)
          VALUES (?, ?, ?, ?, CURRENT_TIMESTAMP)
        `, [orderId, userType, parseFloat(latitude), parseFloat(longitude)]);

        // Broadcast to everyone in order room (customer, delivery boy, admin)
        io.to(`order_${orderId}`).emit('location_updated', {
          orderId,
          userType,
          latitude: parseFloat(latitude),
          longitude: parseFloat(longitude),
          timestamp: new Date().toISOString()
        });
      } catch (err) {
        console.error('Socket update_location error:', err);
      }
    });

    // Presentation Feature: "Simulate Movement"
    // Animates delivery partner moving closer to customer along steps
    socket.on('start_simulation', async ({ orderId }) => {
      try {
        if (activeSimulations.has(orderId)) {
          clearInterval(activeSimulations.get(orderId));
          activeSimulations.delete(orderId);
        }

        const order = await dbAsync.get(`
          SELECT o.*, a.latitude as dest_lat, a.longitude as dest_lng
          FROM orders o
          LEFT JOIN addresses a ON o.address_id = a.id
          WHERE o.id = ?
        `, [orderId]);

        if (!order) return;

        // Destination is customer live location or address
        let destLat = order.dest_lat || 12.9716;
        let destLng = order.dest_lng || 77.6412;

        const custLoc = await dbAsync.get(
          'SELECT latitude, longitude FROM live_locations WHERE order_id = ? AND user_type = "customer" ORDER BY updated_at DESC LIMIT 1',
          [orderId]
        );
        if (custLoc) {
          destLat = custLoc.latitude;
          destLng = custLoc.longitude;
        }

        // Get latest delivery position or start slightly southwest
        let currentLat = destLat - 0.012;
        let currentLng = destLng - 0.014;

        const deliveryLoc = await dbAsync.get(
          'SELECT latitude, longitude FROM live_locations WHERE order_id = ? AND user_type = "delivery" ORDER BY updated_at DESC LIMIT 1',
          [orderId]
        );
        if (deliveryLoc) {
          currentLat = deliveryLoc.latitude;
          currentLng = deliveryLoc.longitude;
        }

        const totalSteps = 12;
        let step = 0;

        const latStep = (destLat - currentLat) / totalSteps;
        const lngStep = (destLng - currentLng) / totalSteps;

        io.to(`order_${orderId}`).emit('simulation_status', {
          status: 'started',
          message: 'Delivery movement simulation started! Delivery partner is en route.'
        });

        const interval = setInterval(async () => {
          step++;
          currentLat += latStep;
          currentLng += lngStep;

          // Add slight natural road zigzag jitter
          const jitterLat = (Math.random() - 0.5) * 0.0003;
          const jitterLng = (Math.random() - 0.5) * 0.0003;
          const emitLat = parseFloat((currentLat + jitterLat).toFixed(6));
          const emitLng = parseFloat((currentLng + jitterLng).toFixed(6));

          // Save coordinate to database
          await dbAsync.run(`
            INSERT INTO live_locations (order_id, user_type, latitude, longitude, updated_at)
            VALUES (?, 'delivery', ?, ?, CURRENT_TIMESTAMP)
          `, [orderId, emitLat, emitLng]);

          // Broadcast to client map markers
          io.to(`order_${orderId}`).emit('location_updated', {
            orderId,
            userType: 'delivery',
            latitude: emitLat,
            longitude: emitLng,
            step,
            totalSteps,
            isSimulated: true,
            timestamp: new Date().toISOString()
          });

          if (step >= totalSteps) {
            clearInterval(interval);
            activeSimulations.delete(orderId);
            io.to(`order_${orderId}`).emit('simulation_status', {
              status: 'arrived',
              message: 'Delivery partner has arrived at customer location!'
            });
          }
        }, 1500);

        activeSimulations.set(orderId, interval);
      } catch (err) {
        console.error('Simulation error:', err);
      }
    });

    socket.on('stop_simulation', ({ orderId }) => {
      if (activeSimulations.has(orderId)) {
        clearInterval(activeSimulations.get(orderId));
        activeSimulations.delete(orderId);
        io.to(`order_${orderId}`).emit('simulation_status', { status: 'stopped', message: 'Simulation stopped.' });
      }
    });

    socket.on('disconnect', () => {
      // socket disconnected
    });
  });
}

module.exports = { setupLocationSocket };
