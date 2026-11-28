"use client";

import React, { useEffect, useState } from "react";
import { previewSecretId } from "../../config";
import styles from "./IframePreview.css";

export default function BlogPreview(props) {
  const { displayed } = props.document;
  const [origin, setOrigin] = useState("");

  useEffect(() => {
    if (typeof window !== "undefined") {
      setOrigin(window.location.origin);
    }
  }, []);

  const slug = displayed?.slug?.current;
  if (!slug) {
    return (
      <div style={{ padding: "1.5rem", color: "#666", fontSize: "0.875rem" }}>
        The post requires a slug before it can be previewed.
      </div>
    );
  }

  const previewSecret = previewSecretId || "";
  const url = `${origin || ""}/api/draft?secret=${encodeURIComponent(previewSecret)}&slug=${encodeURIComponent(slug)}`;

  return (
    <div className={styles.componentWrapper}>
      <div className={styles.iframeContainer}>
        <iframe
          src={url}
          frameBorder={"0"}
          title="Live Preview"
          style={{ width: "100%", height: "100%", minHeight: "800px", border: "none" }}
        />
      </div>
    </div>
  );
}
