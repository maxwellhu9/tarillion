/** Category procedures. See docs/SCHEMA_AND_API.md § categories. */

import { db } from "@/server/db";
import { Category } from "@/server/models/responses";
import { createTRPCRouter, publicProcedure } from "../trpc";

const getCategories = publicProcedure
  .output(Category.array())
  .query(() =>
    db.query.categoriesTable.findMany({ orderBy: { name: "asc", id: "asc" } }),
  );

export const categoriesApiRouter = createTRPCRouter({ getCategories });
