import type { DataModelFromSchemaDefinition, DocumentByName, TableNamesInDataModel } from "convex/server";
import type { GenericId } from "convex/values";
import schema from "../schema";
export type DataModel = DataModelFromSchemaDefinition<typeof schema>;
export type Id<T extends TableNamesInDataModel<DataModel>> = GenericId<T>;
export type Doc<T extends TableNamesInDataModel<DataModel>> = DocumentByName<DataModel, T>;
