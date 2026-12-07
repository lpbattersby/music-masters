import { sql } from "drizzle-orm";
import {
  integer,
  sqliteTable,
  text,
  primaryKey,
  check,
  unique,
} from "drizzle-orm/sqlite-core";
import { v4 as uuidv4 } from "uuid";

export const users = sqliteTable("users", {
  userId: text("user_id")
    .primaryKey()
    .$default(() => uuidv4()),
  username: text("username").notNull().unique(),
  displayName: text("display_name").notNull(),
  passwordHash: text("password_hash").notNull(),
  createdAt: text("created_at")
    .notNull()
    .default(sql`(datetime('now'))`),
});

export const groups = sqliteTable(
  "groups",
  {
    groupId: text("group_id")
      .primaryKey()
      .$default(() => uuidv4()),
    name: text("name").notNull(),
    description: text("description").notNull(),
    submissionWindowDays: integer("submission_window_days").notNull(),
    votingWindowDays: integer("voting_window_days").notNull(),
    createdAt: text("created_at")
      .notNull()
      .default(sql`(datetime('now'))`),
    createdBy: text("created_by")
      .notNull()
      .references(() => users.userId),
  },
  (table) => [
    check(
      "groups_submission_window_positive",
      sql`${table.submissionWindowDays} > 0`,
    ),
    check("groups_voting_window_positive", sql`${table.votingWindowDays} > 0`),
  ],
);

export const memberships = sqliteTable(
  "memberships",
  {
    groupId: text("group_id")
      .notNull()
      .references(() => groups.groupId),
    userId: text("user_id")
      .notNull()
      .references(() => users.userId),
    joinedAt: text("joined_at")
      .notNull()
      .default(sql`(datetime('now'))`),
  },
  (table) => [primaryKey({ columns: [table.groupId, table.userId] })],
);

export const rounds = sqliteTable(
  "rounds",
  {
    roundId: text("round_id")
      .primaryKey()
      .$default(() => uuidv4()),
    groupId: text("group_id")
      .notNull()
      .references(() => groups.groupId),
    name: text("name").notNull(),
    description: text("description").notNull(),
    roundNumber: integer("round_number").notNull(),
    submissionDeadline: text("submission_deadline").notNull(),
    votingDeadline: text("voting_deadline").notNull(),
    createdAt: text("created_at")
      .notNull()
      .default(sql`(datetime('now'))`),
  },
  (table) => [
    unique("rounds_group_round_number_unique").on(
      table.groupId,
      table.roundNumber,
    ),
    check(
      "rounds_voting_deadline_after_submission",
      sql`${table.votingDeadline} > ${table.submissionDeadline}`,
    ),
  ],
);

export const songSubmissions = sqliteTable(
  "song_submissions",
  {
    submissionId: text("submission_id")
      .primaryKey()
      .$default(() => uuidv4()),
    userId: text("user_id")
      .notNull()
      .references(() => users.userId),
    roundId: text("round_id")
      .notNull()
      .references(() => rounds.roundId),
    songUrl: text("song_url").notNull(),
  },
  (table) => [
    unique("song_submissions_user_round_unique").on(
      table.userId,
      table.roundId,
    ),
  ],
);

export const songRankings = sqliteTable(
  "song_rankings",
  {
    userId: text("user_id")
      .notNull()
      .references(() => users.userId),
    roundId: text("round_id")
      .notNull()
      .references(() => rounds.roundId),
    submissionId: text("submission_id")
      .notNull()
      .references(() => songSubmissions.submissionId),
    rank: integer("rank").notNull(),
    createdAt: text("created_at")
      .notNull()
      .default(sql`(datetime('now'))`),
  },
  (table) => [
    primaryKey({ columns: [table.userId, table.roundId, table.rank] }),
    unique("song_rankings_user_round_submission_unique").on(
      table.userId,
      table.roundId,
      table.submissionId,
    ),
    check("song_rankings_rank_positive", sql`${table.rank} > 0`),
  ],
);

export type User = typeof users.$inferSelect;
export type NewUser = typeof users.$inferInsert;

export type Group = typeof groups.$inferSelect;
export type NewGroup = typeof groups.$inferInsert;

export type Membership = typeof memberships.$inferSelect;
export type NewMembership = typeof memberships.$inferInsert;

export type Round = typeof rounds.$inferSelect;
export type NewRound = typeof rounds.$inferInsert;

export type SongSubmission = typeof songSubmissions.$inferSelect;
export type NewSongSubmission = typeof songSubmissions.$inferInsert;

export type SongRanking = typeof songRankings.$inferSelect;
export type NewSongRanking = typeof songRankings.$inferInsert;
