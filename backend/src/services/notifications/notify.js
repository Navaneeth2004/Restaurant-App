'use strict';
/** Tells the staff screens of some restaurants to re-read their notifications (the event carries no data). */
const bus = require('../../realtime/bus');
const events = require('../../realtime/order-events');

function notify(restaurantIds) {
  for (const id of restaurantIds) events.notificationsUpdated({ emit: (event, data) => bus.emit(id, event, data) });
}

module.exports = { notify };
