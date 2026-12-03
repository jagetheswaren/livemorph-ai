import mongoose, { Schema } from "mongoose";

export interface UserDoc {
  email: string;
  name: string;
  passwordHash: string;
  createdAt: Date;
}

const UserSchema = new Schema<UserDoc>(
  {
    email: { type: String, required: true, unique: true, lowercase: true, trim: true },
    name: { type: String, required: true, trim: true },
    passwordHash: { type: String, required: true },
  },
  { timestamps: true }
);

export const UserModel =
  mongoose.models.User ?? mongoose.model<UserDoc>("User", UserSchema);
