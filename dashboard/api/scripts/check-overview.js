import assert from 'node:assert/strict';
import { projectProtectionStatus } from '../src/services/protectionStatus.js';

const plans = {
  free: {
    antiNuke: true,
    raidDefense: true,
    linkScanning: true,
    backups: true,
    tracking: false,
    verification: false,
    alerts: true
  },
  restricted: {
    antiNuke: true,
    raidDefense: true,
    linkScanning: true,
    backups: true,
    tracking: true,
    verification: true,
    alerts: true
  }
};

const enabledSnapshot = {
  maintenanceMode: false,
  plans,
  guilds: {
    '123': { enabled: true, plan: 'free', overrides: {}, featurePlans: {} }
  }
};

const enabled = projectProtectionStatus({}, enabledSnapshot, '123');
assert.equal(enabled.guildEnabled, true);
assert.equal(enabled.antiNukeEnabled, true);
assert.equal(enabled.raidProtectionEnabled, true);
assert.equal(enabled.linkScanningEnabled, true);
assert.equal(enabled.backupsEnabled, true);
assert.equal(enabled.backupsAutoSchedule, 'off');
assert.equal(enabled.trackingEnabled, false);

const scheduledBackups = projectProtectionStatus({
  backups: { autoSchedule: 'weekly' }
}, enabledSnapshot, '123');
assert.equal(scheduledBackups.backupsAutoSchedule, 'weekly');

const invalidBackupSchedule = projectProtectionStatus({
  backups: { autoSchedule: 'hourly' }
}, enabledSnapshot, '123');
assert.equal(invalidBackupSchedule.backupsAutoSchedule, 'off');

const disabledGuild = projectProtectionStatus({}, {
  ...enabledSnapshot,
  guilds: { '123': { enabled: false, plan: 'restricted' } }
}, '123');
assert.equal(disabledGuild.status, 'disabled');
assert.equal(disabledGuild.antiNukeEnabled, false);
assert.equal(disabledGuild.linkScanningEnabled, false);
assert.equal(disabledGuild.backupsEnabled, false);

const maintenance = projectProtectionStatus({}, { ...enabledSnapshot, maintenanceMode: true }, '123');
assert.equal(maintenance.status, 'disabled');
assert.equal(maintenance.raidProtectionEnabled, false);

const overridden = projectProtectionStatus({
  antinuke: { enabled: false },
  raid: { enabled: false }
}, {
  ...enabledSnapshot,
  guilds: {
    '123': {
      enabled: true,
      plan: 'free',
      overrides: { antiNuke: true, linkScanning: false },
      featurePlans: { backups: 'restricted' }
    }
  }
}, '123');
assert.equal(overridden.antiNukeEnabled, false);
assert.equal(overridden.raidProtectionEnabled, false);
assert.equal(overridden.linkScanningEnabled, false);
assert.equal(overridden.backupsEnabled, true);

const unavailable = projectProtectionStatus({ antinuke: { enabled: false } }, null, '123');
assert.equal(unavailable.controlAvailable, false);
assert.equal(unavailable.guildEnabled, null);
assert.equal(unavailable.antiNukeEnabled, false);
assert.equal(unavailable.linkScanningEnabled, null);
assert.equal(unavailable.backupsEnabled, null);

console.log('Overview protection status checks passed.');
