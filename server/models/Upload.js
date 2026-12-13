import mongoose from 'mongoose';

const uploadSchema = new mongoose.Schema(
  {
    name: { type: String, required: true },
    type: { type: String, default: 'application/octet-stream' },
    size: { type: Number, required: true },
    data: { type: Buffer, required: true }
  },
  { timestamps: true }
);

export const Upload = mongoose.models.Upload || mongoose.model('Upload', uploadSchema);
