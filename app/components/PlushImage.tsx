"use client";

import { useCallback, useState } from "react";

type PlushImageProps = {
  src: string;
  alt: string;
};

export default function PlushImage({ src, alt }: PlushImageProps) {
  const [failedSrc, setFailedSrc] = useState<string | null>(null);
  const hasError = !src || failedSrc === src;
  const inspectImage = useCallback(
    (image: HTMLImageElement | null) => {
      if (image?.complete && image.naturalWidth === 0) setFailedSrc(src);
    },
    [src],
  );

  return (
    <div className="image-frame">
      {!hasError ? (
        // 원본 비율과 파일명을 그대로 유지하는 아카이브 이미지입니다.
        // eslint-disable-next-line @next/next/no-img-element
        <img
          ref={inspectImage}
          src={src}
          alt={alt}
          onError={() => setFailedSrc(src)}
        />
      ) : (
        <div
          className="image-placeholder"
          role="img"
          aria-label={`${alt} 사진 준비 중`}
        >
          <span className="placeholder-bolt" aria-hidden="true">
            ϟ
          </span>
          <p>IMAGE COMING SOON</p>
        </div>
      )}
    </div>
  );
}
