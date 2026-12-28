import { body, objectId, route } from "@/lib/http";
import { episodesBody, setEpisodes } from "@/lib/progress";

export const PUT = route(async (req, { entryId }) => setEpisodes(objectId.parse(entryId), await body(req, episodesBody)));
