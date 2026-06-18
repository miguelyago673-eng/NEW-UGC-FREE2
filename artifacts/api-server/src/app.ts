import express, { type Express, type Request, type Response, type NextFunction } from "express";
import cors from "cors";
import cookieParser from "cookie-parser";
import pinoHttp from "pino-http";
import { authMiddleware } from "./middlewares/authMiddleware";
import router from "./routes";
import { logger } from "./lib/logger";
import { alertError500 } from "./lib/discord-alerts";

const app: Express = express();

app.use(
  pinoHttp({
    logger,
    serializers: {
      req(req) {
        return {
          id: req.id,
          method: req.method,
          url: req.url?.split("?")[0],
        };
      },
      res(res) {
        return {
          statusCode: res.statusCode,
        };
      },
    },
  }),
);
app.use(cors({ credentials: true, origin: true }));
app.use(cookieParser());
app.use(express.json());
app.use(express.urlencoded({ extended: true }));
app.use(authMiddleware);

app.use("/api", router);

// Global error handler — catches unhandled errors from any route
app.use((err: unknown, req: Request, res: Response, _next: NextFunction) => {
  const method = req.method;
  const path = req.path;

  req.log.error({ err }, "Unhandled error");
  alertError500(method, path, err);

  res.status(500).json({ error: "Internal server error" });
});

export default app;
