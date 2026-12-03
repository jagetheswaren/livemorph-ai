import mongoose, { Schema } from "mongoose";
import type { MorphStack } from "@livemorph/shared";

export interface RemixDoc {
  userId?: string;
  stack: MorphStack;
  tags: string[];
  createdAt: Date;
}

const RemixSchema = new Schema<RemixDoc>(
  {
    userId: { type: String, index: true },
    stack: { type: Schema.Types.Mixed, required: true },
    tags: [{ type: String }],
  },
  { timestamps: true }
);

export const RemixModel =
  mongoose.models.Remix ?? mongoose.model<RemixDoc>("Remix", RemixSchema);
