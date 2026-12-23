const { withEntitlementsPlist } = require('expo/config-plugins');

/**
 * Reminders are scheduled on the device, so the push entitlement is not needed.
 * Leaving it in stops the app being signed with a free Apple ID.
 */
module.exports = (config) =>
  withEntitlementsPlist(config, (c) => {
    delete c.modResults['aps-environment'];
    return c;
  });
