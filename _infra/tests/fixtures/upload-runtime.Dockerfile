FROM alpine:3.22
RUN mkdir -p /app/uploads && chown -R 10001:10001 /app
USER 10001:10001
CMD ["sleep", "600"]
