import mongoose, { Schema } from "mongoose";
import type { MorphStack } from "@livemorph/shared";

export interface ProjectDoc {
  userId?: string;
  title: string;
  stack: MorphStack;
  providerUsed: "decart" | "mediapipe-fit" | "local-shader";
  durationSeconds: number;
  notes?: string;
  createdAt: Date;
}

const ProjectSchema = new Schema<ProjectDoc>(
  {
    userId: { type: String, index: true },
    title: { type: String, required: true, trim: true },
    stack: { type: Schema.Types.Mixed, required: true },
    providerUsed: {
      type: String,
      enum: ["decart", "mediapipe-fit", "local-shader"],
      default: "mediapipe-fit",
    },
    durationSeconds: { type: Number, default: 0 },
    notes: { type: String },
  },
  { timestamps: true }
);

export const ProjectModel =
  mongoose.models.Project ?? mongoose.model<ProjectDoc>("Project", ProjectSchema);
