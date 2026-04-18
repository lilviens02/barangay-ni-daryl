import React from "react";
import RequestModal from "./RequestModal";

export default function SubmitRequest() {
  return <RequestModal close={() => window.history.back()} onSubmitted={() => {}} />;
}
