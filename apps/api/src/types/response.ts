export type ApiResponse<T> =
  | { data: T; requestId: string }
  | {
      error: { code: string; message: string };
      requestId: string;
    };
