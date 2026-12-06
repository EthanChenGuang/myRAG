// AWS Lambda handler. Function URL requests get /health only; a direct (IAM) invoke runs the measurement.
const { runAll } = require('./probe-core.cjs');

exports.handler = async (event) => {
  if (event && event.requestContext && event.requestContext.http) {
    return { statusCode: 200, headers: { 'content-type': 'application/json' }, body: '{"ok":true}' };
  }
  return { region: process.env.AWS_REGION, ...(await runAll()) };
};
