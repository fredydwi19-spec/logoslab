DROP TABLE `game_adventure_scenes`;--> statement-breakpoint
ALTER TABLE `projects` MODIFY COLUMN `game_type` enum('QUIZ','FILL_THE_BLANK','WORD_SEARCH','CROSSWORD');