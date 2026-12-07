import mongoose from "mongoose";

export const FORMATS = ["round-robin", "knockout", "group-knockout"];
export const SPORTS = ["football", "cricket", "basketball", "badminton", "volleyball", "other"];
export const TOURNAMENT_STATUS = ["draft", "registration", "ongoing", "completed"];

const tournamentSchema = new mongoose.Schema(
  {
    name: { type: String, required: true, trim: true },
    sport: { type: String, enum: SPORTS, default: "other" },
    format: { type: String, enum: FORMATS, required: true },
    venue: { type: String, trim: true, default: "" },
    description: { type: String, trim: true, default: "" },
    startDate: { type: Date },
    endDate: { type: Date },
    maxTeams: { type: Number, default: 16, min: 2 },
    pointsWin: { type: Number, default: 3 },
    pointsDraw: { type: Number, default: 1 },
    pointsLoss: { type: Number, default: 0 },
    status: { type: String, enum: TOURNAMENT_STATUS, default: "draft" },
    fixturesGenerated: { type: Boolean, default: false },

    // group-knockout config: how many groups to split teams into, and how many
    // top teams from each group advance to the knockout phase.
    numGroups: { type: Number, default: 2, min: 1 },
    teamsAdvancingPerGroup: { type: Number, default: 2, min: 1 },
    // Set true once the knockout phase has been generated from group results.
    knockoutGenerated: { type: Boolean, default: false },

    organizer: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true },
  },
  { timestamps: true }
);

export default mongoose.model("Tournament", tournamentSchema);
