"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import PlushImage from "./PlushImage";

type Plush = {
  id?: string;
  name: string;
  year: number;
  series: string;
  size: string;
  region: string;
  price?: number | null;
  image?: string;
  images?: string[];
  link?: string;
  sourceUrl?: string;
  tags?: string[];
};

type ArchiveGalleryProps = {
  plushies: Plush[];
};

type SortOption = "likes" | "price-desc" | "price-asc";

const LIKES_STORAGE_KEY = "pikachu-plush-archive-likes-v2";

function getPlushImages(plush: Plush) {
  if (plush.images?.length) return plush.images;
  return plush.image ? [plush.image] : [];
}

function getPlushId(plush: Plush) {
  return plush.id ?? `${plush.year}-${plush.name}`;
}

function formatPrice(price?: number | null) {
  return typeof price === "number"
    ? `${price.toLocaleString("ko-KR")}원`
    : "가격 정보 없음";
}

export default function ArchiveGallery({ plushies }: ArchiveGalleryProps) {
  const [query, setQuery] = useState("");
  const [selected, setSelected] = useState<Plush | null>(null);
  const [selectedImageIndex, setSelectedImageIndex] = useState(0);
  const [likedIds, setLikedIds] = useState<string[]>([]);
  const [likeCounts, setLikeCounts] = useState<Record<string, number>>({});
  const [pendingLikeIds, setPendingLikeIds] = useState<string[]>([]);
  const [sortBy, setSortBy] = useState<SortOption>("likes");
  const closeButtonRef = useRef<HTMLButtonElement>(null);
  const likedIdSet = useMemo(() => new Set(likedIds), [likedIds]);

  useEffect(() => {
    const controller = new AbortController();
    const frame = window.requestAnimationFrame(() => {
      try {
        const storedLikes = JSON.parse(
          window.localStorage.getItem(LIKES_STORAGE_KEY) ?? "[]",
        );

        if (Array.isArray(storedLikes)) {
          setLikedIds(
            storedLikes.filter((value): value is string => typeof value === "string"),
          );
        }
      } catch {
        window.localStorage.removeItem(LIKES_STORAGE_KEY);
      }
    });

    fetch("/api/likes", { signal: controller.signal })
      .then((response) => {
        if (!response.ok) throw new Error("좋아요 수를 불러오지 못했습니다.");
        return response.json() as Promise<{ counts?: Record<string, number> }>;
      })
      .then((data) => setLikeCounts(data.counts ?? {}))
      .catch((error: unknown) => {
        if (error instanceof DOMException && error.name === "AbortError") return;
      });

    return () => {
      controller.abort();
      window.cancelAnimationFrame(frame);
    };
  }, []);

  const filteredPlushies = useMemo(() => {
    const normalizedQuery = query.trim().toLocaleLowerCase("ko-KR");

    if (!normalizedQuery) return plushies;

    return plushies.filter((plush) => {
      const searchableText = [
        plush.name,
        String(plush.year),
        plush.series,
        plush.size,
        plush.region,
        String(plush.price ?? ""),
        ...(plush.tags ?? []),
      ]
        .join(" ")
        .toLocaleLowerCase("ko-KR");

      return searchableText.includes(normalizedQuery);
    });
  }, [plushies, query]);

  const sortedPlushies = useMemo(() => {
    return [...filteredPlushies].sort((a, b) => {
      if (sortBy === "likes") {
        const likeDifference =
          (likeCounts[getPlushId(b)] ?? 0) -
          (likeCounts[getPlushId(a)] ?? 0);

        return likeDifference;
      }

      const aPrice = typeof a.price === "number" ? a.price : null;
      const bPrice = typeof b.price === "number" ? b.price : null;

      if (aPrice === null && bPrice === null) return 0;
      if (aPrice === null) return 1;
      if (bPrice === null) return -1;

      return sortBy === "price-desc" ? bPrice - aPrice : aPrice - bPrice;
    });
  }, [filteredPlushies, likeCounts, sortBy]);

  useEffect(() => {
    if (!selected) return;

    const previousOverflow = document.body.style.overflow;
    const imageCount = getPlushImages(selected).length;
    document.body.style.overflow = "hidden";
    closeButtonRef.current?.focus();

    const handleModalKeys = (event: KeyboardEvent) => {
      if (event.key === "Escape") setSelected(null);

      if (imageCount > 1 && event.key === "ArrowLeft") {
        setSelectedImageIndex(
          (current) => (current - 1 + imageCount) % imageCount,
        );
      }

      if (imageCount > 1 && event.key === "ArrowRight") {
        setSelectedImageIndex((current) => (current + 1) % imageCount);
      }
    };

    window.addEventListener("keydown", handleModalKeys);

    return () => {
      document.body.style.overflow = previousOverflow;
      window.removeEventListener("keydown", handleModalKeys);
    };
  }, [selected]);

  const openPlush = (plush: Plush) => {
    setSelectedImageIndex(0);
    setSelected(plush);
  };

  const toggleLike = async (plush: Plush) => {
    const plushId = getPlushId(plush);
    if (pendingLikeIds.includes(plushId)) return;

    const wasLiked = likedIdSet.has(plushId);
    const nextLikedIds = wasLiked
      ? likedIds.filter((id) => id !== plushId)
      : [...likedIds, plushId];
    const delta = wasLiked ? -1 : 1;
    const previousCount = likeCounts[plushId] ?? 0;

    setLikedIds(nextLikedIds);
    setPendingLikeIds((current) => [...current, plushId]);
    setLikeCounts((current) => ({
      ...current,
      [plushId]: Math.max((current[plushId] ?? 0) + delta, 0),
    }));
    window.localStorage.setItem(
      LIKES_STORAGE_KEY,
      JSON.stringify(nextLikedIds),
    );

    try {
      const response = await fetch("/api/likes", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ plushId, delta }),
      });

      if (!response.ok) throw new Error("좋아요를 저장하지 못했습니다.");

      const data = (await response.json()) as { count?: number };
      setLikeCounts((current) => ({
        ...current,
        [plushId]:
          typeof data.count === "number" ? data.count : current[plushId] ?? 0,
      }));
    } catch {
      setLikedIds(likedIds);
      setLikeCounts((current) => ({
        ...current,
        [plushId]: previousCount,
      }));
      window.localStorage.setItem(LIKES_STORAGE_KEY, JSON.stringify(likedIds));
    } finally {
      setPendingLikeIds((current) =>
        current.filter((id) => id !== plushId),
      );
    }
  };

  const selectedImages = selected ? getPlushImages(selected) : [];
  const selectedLink = selected?.link || selected?.sourceUrl;

  return (
    <main>
      <section className="archive-section" aria-labelledby="collection-title">
        <div className="archive-top">
          <div className="archive-title">
            <h1 id="collection-title">Pikachu Plush Archive</h1>
          </div>

          <div className="search-area">
            <div className="search-box">
              <span className="search-icon" aria-hidden="true" />
              <input
                id="archive-search"
                type="search"
                aria-label="아카이브 검색"
                value={query}
                onChange={(event) => setQuery(event.target.value)}
                placeholder="이름, 연도, 종류, 지역, 태그로 검색"
                autoComplete="off"
              />
              {query && (
                <button
                  className="clear-search"
                  type="button"
                  onClick={() => setQuery("")}
                  aria-label="검색어 지우기"
                >
                  ×
                </button>
              )}
            </div>
          </div>
        </div>

        <div className="result-bar" aria-live="polite">
          <div className="result-summary">
            <p>
              SHOWING{" "}
              <strong>
                {String(filteredPlushies.length).padStart(2, "0")}
              </strong>{" "}
              OF {String(plushies.length).padStart(2, "0")}
            </p>
            {query && <p className="active-query">“{query}”</p>}
          </div>

          <div className="sort-control">
            <label htmlFor="archive-sort">정렬</label>
            <select
              id="archive-sort"
              value={sortBy}
              onChange={(event) => setSortBy(event.target.value as SortOption)}
            >
              <option value="likes">좋아요 순</option>
              <option value="price-desc">가격 높은 순</option>
              <option value="price-asc">가격 낮은 순</option>
            </select>
          </div>
        </div>

        {filteredPlushies.length > 0 ? (
          <div className="plush-grid">
            {sortedPlushies.map((plush) => (
              <article
                className="plush-card"
                key={getPlushId(plush)}
              >
                <button
                  className="thumbnail-button"
                  type="button"
                  onClick={() => openPlush(plush)}
                  aria-label={`${plush.name} 상세정보 보기`}
                >
                  <PlushImage
                    src={
                      getPlushImages(plush)[0]
                        ? `/${getPlushImages(plush)[0]}`
                        : ""
                    }
                    alt={plush.name}
                  />
                  <span className="thumbnail-hover" aria-hidden="true">
                    <span>VIEW</span>
                    <span>↗</span>
                  </span>
                </button>
                <button
                  className={`like-button ${
                    likedIdSet.has(getPlushId(plush)) ? "is-liked" : ""
                  }`}
                  type="button"
                  onClick={() => toggleLike(plush)}
                  disabled={pendingLikeIds.includes(getPlushId(plush))}
                  aria-label={`${plush.name} 좋아요 ${
                    likedIdSet.has(getPlushId(plush)) ? "취소" : "추가"
                  }`}
                  aria-pressed={likedIdSet.has(getPlushId(plush))}
                >
                  <span aria-hidden="true">
                    {likedIdSet.has(getPlushId(plush)) ? "♥" : "♡"}
                  </span>
                </button>
              </article>
            ))}
          </div>
        ) : (
          <div className="empty-state">
            <span aria-hidden="true">ϟ</span>
            <h2>검색 결과가 없습니다.</h2>
            <p>다른 이름이나 태그로 다시 검색해보세요.</p>
            <button type="button" onClick={() => setQuery("")}>
              전체 아카이브 보기
            </button>
          </div>
        )}
      </section>

      <footer>
        <p>
          문의 주소 :{" "}
          <a href="mailto:plushkachu@gmail.com">plushkachu@gmail.com</a>
        </p>
      </footer>

      {selected && (
        <div
          className="modal-backdrop"
          role="presentation"
          onMouseDown={(event) => {
            if (event.target === event.currentTarget) setSelected(null);
          }}
        >
          <section
            className="plush-modal"
            role="dialog"
            aria-modal="true"
            aria-labelledby="plush-modal-title"
          >
            <button
              ref={closeButtonRef}
              className="modal-close"
              type="button"
              onClick={() => setSelected(null)}
              aria-label="상세정보 닫기"
            >
              ×
            </button>

            <div className="modal-image">
              <PlushImage
                src={
                  selectedImages[selectedImageIndex]
                    ? `/${selectedImages[selectedImageIndex]}`
                    : ""
                }
                alt={`${selected.name} 이미지 ${selectedImageIndex + 1}`}
              />

              {selectedImages.length > 1 && (
                <>
                  <button
                    className="image-nav image-nav-prev"
                    type="button"
                    onClick={() =>
                      setSelectedImageIndex(
                        (current) =>
                          (current - 1 + selectedImages.length) %
                          selectedImages.length,
                      )
                    }
                    aria-label="이전 이미지"
                  >
                    ←
                  </button>
                  <button
                    className="image-nav image-nav-next"
                    type="button"
                    onClick={() =>
                      setSelectedImageIndex(
                        (current) => (current + 1) % selectedImages.length,
                      )
                    }
                    aria-label="다음 이미지"
                  >
                    →
                  </button>
                  <p className="image-counter" aria-live="polite">
                    {selectedImageIndex + 1} / {selectedImages.length}
                  </p>
                </>
              )}
            </div>

            <div className="modal-content">
              <p className="modal-kicker">
                {selected.region} · {selected.year}
              </p>
              <h2 id="plush-modal-title">{selected.name}</h2>

              <dl className="details">
                <div>
                  <dt>PRICE</dt>
                  <dd>{formatPrice(selected.price)}</dd>
                </div>
                <div>
                  <dt>LIKES</dt>
                  <dd className="likes-value" aria-live="polite">
                    ♥ {likeCounts[getPlushId(selected)] ?? 0}
                  </dd>
                </div>
                <div>
                  <dt>YEAR</dt>
                  <dd>{selected.year}</dd>
                </div>
                <div>
                  <dt>TYPE</dt>
                  <dd>{selected.series}</dd>
                </div>
                <div>
                  <dt>SIZE</dt>
                  <dd>{selected.size}</dd>
                </div>
                <div>
                  <dt>REGION</dt>
                  <dd>{selected.region}</dd>
                </div>
              </dl>

              {selectedLink && (
                <a
                  className="detail-link"
                  href={selectedLink}
                  target="_blank"
                  rel="noreferrer"
                >
                  관련 링크 보기 ↗
                </a>
              )}
            </div>
          </section>
        </div>
      )}
    </main>
  );
}
