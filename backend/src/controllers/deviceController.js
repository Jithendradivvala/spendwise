import RegisteredDevice from "../models/RegisteredDevice.js";
import TransactionDraft from "../models/TransactionDraft.js";

export const registerDevice = async (req, res, next) => {
  try {
    const { deviceId, deviceName, platform, appVersion, listenerEnabled, isPaused } = req.body;
    const cleanDeviceId = String(deviceId || "").trim();

    if (!cleanDeviceId) {
      return res.status(400).json({
        success: false,
        message: "deviceId is required",
      });
    }

    const allowedPlatform = ["android", "web", "ios"].includes(platform) ? platform : "android";

    const device = await RegisteredDevice.findOneAndUpdate(
      { user: req.user._id, deviceId: cleanDeviceId },
      {
        user: req.user._id,
        deviceId: cleanDeviceId,
        deviceName: deviceName ? String(deviceName).trim() : "Android Device",
        platform: allowedPlatform,
        appVersion: appVersion ? String(appVersion).trim() : "1.0.0",
        listenerEnabled: Boolean(listenerEnabled),
        isPaused: Boolean(isPaused),
        isActive: true,
        lastSyncAt: new Date(),
      },
      { upsert: true, new: true, setDefaultsOnInsert: true }
    );

    return res.status(200).json({
      success: true,
      message: "Device registered",
      data: { device },
    });
  } catch (err) {
    return next(err);
  }
};

export const getSyncStatus = async (req, res, next) => {
  try {
    const [devices, pendingDraftCount] = await Promise.all([
      RegisteredDevice.find({ user: req.user._id, isActive: true }).sort({ lastSyncAt: -1 }),
      TransactionDraft.countDocuments({ user: req.user._id, draftStatus: "pending_review" }),
    ]);

    const latestDevice = devices[0] || null;

    return res.status(200).json({
      success: true,
      data: {
        devices,
        connectedDeviceCount: devices.length,
        pendingDraftCount,
        isMonitoringPaused: latestDevice ? Boolean(latestDevice.isPaused) : false,
        lastSyncAt: latestDevice?.lastSyncAt || null,
      },
    });
  } catch (err) {
    return next(err);
  }
};

export const setDevicePauseState = async (req, res, next) => {
  try {
    const { isPaused, listenerEnabled } = req.body;
    const device = await RegisteredDevice.findOne({
      user: req.user._id,
      deviceId: String(req.params.deviceId || "").trim(),
      isActive: true,
    });

    if (!device) {
      return res.status(404).json({
        success: false,
        message: "Active device not found",
      });
    }

    if (typeof isPaused === "boolean") {
      device.isPaused = isPaused;
    }
    if (typeof listenerEnabled === "boolean") {
      device.listenerEnabled = listenerEnabled;
    }
    device.lastSyncAt = new Date();
    await device.save();

    return res.status(200).json({
      success: true,
      message: device.isPaused ? "Monitoring paused" : "Monitoring active",
      data: { device },
    });
  } catch (err) {
    return next(err);
  }
};

export const disconnectDevice = async (req, res, next) => {
  try {
    const device = await RegisteredDevice.findOneAndUpdate(
      {
        user: req.user._id,
        deviceId: String(req.params.deviceId || "").trim(),
      },
      {
        isActive: false,
        listenerEnabled: false,
        lastSyncAt: new Date(),
      },
      { new: true }
    );

    if (!device) {
      return res.status(404).json({
        success: false,
        message: "Device not found",
      });
    }

    return res.status(200).json({
      success: true,
      message: "Device disconnected",
      data: { device },
    });
  } catch (err) {
    return next(err);
  }
};