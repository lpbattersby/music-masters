CREATE TABLE `song_rankings` (
	`user_id` text NOT NULL,
	`round_id` text NOT NULL,
	`submission_id` text NOT NULL,
	`rank` integer NOT NULL,
	`created_at` text DEFAULT (datetime('now')) NOT NULL,
	PRIMARY KEY(`user_id`, `round_id`, `rank`),
	FOREIGN KEY (`user_id`) REFERENCES `users`(`user_id`) ON UPDATE no action ON DELETE no action,
	FOREIGN KEY (`round_id`) REFERENCES `rounds`(`round_id`) ON UPDATE no action ON DELETE no action,
	FOREIGN KEY (`submission_id`) REFERENCES `song_submissions`(`submission_id`) ON UPDATE no action ON DELETE no action,
	CONSTRAINT "song_rankings_rank_positive" CHECK("song_rankings"."rank" > 0)
);
--> statement-breakpoint
CREATE UNIQUE INDEX `song_rankings_user_round_submission_unique` ON `song_rankings` (`user_id`,`round_id`,`submission_id`);