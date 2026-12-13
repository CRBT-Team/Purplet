declare const server: {
  port: number | string;
  fetch(request: Request): Promise<Response>;
};

export default server;
