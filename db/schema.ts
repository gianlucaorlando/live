import { sqliteTable, text, integer } from 'drizzle-orm/sqlite-core';
export const profiles = sqliteTable('profiles', {
 userId: text('user_id').primaryKey(), name: text('name').notNull(), email: text('email').notNull(),
 acceptedAt: text('accepted_at').notNull(), stripeCustomer: text('stripe_customer'), subscription: text('subscription'), status: text('status').notNull().default('free'),
 checkoutRequestId: text('checkout_request_id'), checkoutRequestBody: text('checkout_request_body'),
 checkoutSession: text('checkout_session'), checkoutAt: integer('checkout_at').notNull().default(0),
});
export const savedArticles = sqliteTable('saved_articles', {
 id: text('id').primaryKey(), userId: text('user_id').notNull(), article: text('article').notNull(), createdAt: text('created_at').notNull(),
});
export const personalArticles = sqliteTable('personal_articles', {
 id: text('id').primaryKey(), userId: text('user_id').notNull(), title: text('title').notNull(), body: text('body').notNull(), createdAt: text('created_at').notNull(),
});
