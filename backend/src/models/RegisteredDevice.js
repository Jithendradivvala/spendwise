import mongoose from "mongoose";

const registeredDeviceSchema = new mongoose.Schema(
  {
    user: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
      index: true,
    },
    deviceId: {
      type: String,
      required: true,
      trim: true,
      maxlength: 120,
    },
    deviceName: {
      type: String,
      trim: true,
      maxlength: 120,
      default: "Android Device",
    },
    platform: {
      type: String,
      enum: ["android", "web", "ios"],
      default: "android",
    },
    appVersion: {
      type: String,
      trim: true,
      maxlength: 40,
      default: "1.0.0",
    },
    listenerEnabled: {
      type: Boolean,
      default: false,
    },
    isPaused: {
      type: Boolean,
      default: false,
    },
    isActive: {
      type: Boolean,
      default: true,
    },
    lastSyncAt: {
      type: Date,
      default: Date.now,
    },
  },
  { timestamps: true }
);

registeredDeviceSchema.index({ user: 1, deviceId: 1 }, { unique: true });

const RegisteredDevice = mongoose.model("RegisteredDevice", registeredDeviceSchema);
export default RegisteredDevice;