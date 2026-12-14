# Plan 08-29: the slim `runtime` image of ../Dockerfile, run on AWS Lambda behind a Function URL (eu-west-1).
# Build ../Dockerfile --target runtime first and tag it rag-sidecar:runtime (see retrieval-service.md, "Build").
# The AWS Lambda Web Adapter extension forwards Function URL requests to uvicorn on port 8000; the app is unchanged.
# Record the adapter image digest in the 08-29 summary at build time (owner approval: new binary component).
ARG BASE_IMAGE=rag-sidecar:runtime
FROM public.ecr.aws/awsguru/aws-lambda-adapter:0.9.1 AS adapter

FROM ${BASE_IMAGE}
COPY --from=adapter /lambda-adapter /opt/extensions/lambda-adapter
ENV AWS_LWA_PORT=8000 \
    AWS_LWA_READINESS_CHECK_PATH=/health \
    AWS_LWA_READINESS_CHECK_PROTOCOL=http \
    PYTHONDONTWRITEBYTECODE=1
