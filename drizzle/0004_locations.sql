CREATE TABLE `locations` (
	`key` text PRIMARY KEY NOT NULL,
	`label` text NOT NULL,
	`position` integer NOT NULL
);
--> statement-breakpoint
INSERT INTO `locations` (`key`, `label`, `position`)
SELECT * FROM (
  VALUES
    ('master_closet', 'Master closet', 0),
    ('shower', 'Shower', 1),
    ('master_bathroom', 'Master bathroom', 2),
    ('office', 'Office', 3),
    ('pantry', 'Pantry', 4),
    ('counter', 'Counter', 5),
    ('baking_cabinet', 'Baking cabinet', 6),
    ('sink_cabinet', 'Sink cabinet', 7),
    ('fridge', 'Fridge', 8),
    ('freezer', 'Freezer', 9),
    ('laundry_room', 'Laundry room', 10)
) WHERE EXISTS (SELECT 1 FROM `groceries`);
--> statement-breakpoint
INSERT INTO `locations` (`key`, `label`, `position`)
SELECT * FROM (
  VALUES
    ('bathroom', 'Bathroom', 0),
    ('pantry', 'Pantry', 1),
    ('counter', 'Counter', 2),
    ('fridge', 'Fridge', 3),
    ('freezer', 'Freezer', 4),
    ('laundry_room', 'Laundry room', 5)
) WHERE NOT EXISTS (SELECT 1 FROM `groceries`);
