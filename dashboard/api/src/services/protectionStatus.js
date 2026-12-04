const CONTROL_FEATURES = ['antiNuke', 'raidDefense', 'tracking', 'linkScanning', 'verification', 'backups', 'alerts'];
const BACKUP_AUTO_SCHEDULES = new Set(['daily', 'weekly', 'monthly', 'yearly']);

function isRecord(value) {
  return Boolean(value && typeof value === 'object' && !Array.isArray(value));
}

function getControlFeatureEnabled(snapshot, guildId, feature) {
  if (!isRecord(snapshot) || typeof snapshot.maintenanceMode !== 'boolean' ||
      !isRecord(snapshot.guilds) || !isRecord(snapshot.plans) || !CONTROL_FEATURES.includes(feature)) {
    return null;
  }
  const guildControl = snapshot.guilds[guildId] ?? { enabled: true, plan: 'free' };
  if (!isRecord(guildControl) || typeof guildControl.enabled !== 'boolean') return null;
  if (snapshot.maintenanceMode || !guildControl.enabled) return false;

  const overrides = isRecord(guildControl.overrides) ? guildControl.overrides : {};
  const featurePlans = isRecord(guildControl.featurePlans) ? guildControl.featurePlans : {};
  const plan = featurePlans[feature] || guildControl.plan || 'free';
  const planFeatures = snapshot.plans[plan];
  if (!isRecord(planFeatures)) return null;
  if (typeof overrides[feature] === 'boolean') return overrides[feature];
  return typeof planFeatures[feature] === 'boolean' ? planFeatures[feature] : true;
}

function combineFeatureState(controlEnabled, moduleEnabled = true) {
  if (moduleEnabled === false || controlEnabled === false) return false;
  if (moduleEnabled !== true || controlEnabled === null) return null;
  return true;
}

export function projectProtectionStatus(settings = {}, controlSnapshot, guildId) {
  const controlAvailable = isRecord(controlSnapshot) &&
    typeof controlSnapshot.maintenanceMode === 'boolean' &&
    isRecord(controlSnapshot.guilds) &&
    isRecord(controlSnapshot.plans);
  const guildControl = controlAvailable ? controlSnapshot.guilds[guildId] : null;
  const guildEnabled = controlAvailable
    ? guildControl === undefined ? true : isRecord(guildControl) && typeof guildControl.enabled === 'boolean'
      ? guildControl.enabled : null
    : null;
  const maintenanceMode = controlAvailable ? controlSnapshot.maintenanceMode : null;
  const feature = (key, moduleEnabled = true) =>
    combineFeatureState(getControlFeatureEnabled(controlSnapshot, guildId, key), moduleEnabled);
  const configuredBackupSchedule = settings.backups?.autoSchedule;

  return {
    status: guildEnabled === false || maintenanceMode === true ? 'disabled' : 'runtime_unknown',
    controlAvailable,
    guildEnabled,
    maintenanceMode,
    antiNukeEnabled: feature('antiNuke', settings.antinuke?.enabled !== false),
    raidProtectionEnabled: feature('raidDefense', settings.raid?.enabled !== false),
    linkScanningEnabled: feature('linkScanning'),
    backupsEnabled: feature('backups'),
    backupsAutoSchedule: BACKUP_AUTO_SCHEDULES.has(configuredBackupSchedule) ? configuredBackupSchedule : 'off',
    trackingEnabled: feature('tracking'),
    verificationEnabled: feature('verification'),
    alertsEnabled: feature('alerts')
  };
}
