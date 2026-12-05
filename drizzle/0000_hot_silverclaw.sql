CREATE TABLE `personal_articles` (
	`id` text PRIMARY KEY NOT NULL,
	`user_id` text NOT NULL,
	`title` text NOT NULL,
	`body` text NOT NULL,
	`created_at` text NOT NULL
);
--> statement-breakpoint
CREATE TABLE `profiles` (
	`user_id` text PRIMARY KEY NOT NULL,
	`name` text NOT NULL,
	`email` text NOT NULL,
	`accepted_at` text NOT NULL,
	`stripe_customer` text,
	`subscription` text,
	`status` text DEFAULT 'free' NOT NULL,
	`checkout_session` text,
	`checkout_at` integer DEFAULT 0 NOT NULL
);
--> statement-breakpoint
CREATE TABLE `saved_articles` (
	`id` text PRIMARY KEY NOT NULL,
	`user_id` text NOT NULL,
	`article` text NOT NULL,
	`created_at` text NOT NULL
);
