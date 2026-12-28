import TopicPill from "@/components/topic_pill";
import Link from "next/link";
import ContextBackLink from "@/components/context_back_link";
import DecisionTreeGrowth from "@/components/decision_tree_growth";
import ResponsiveImage from "@/components/responsive_image";
import { getAdjacentPosts, getRelatedPosts } from "@/lib/posts";
import SpainRecapScrolly from "@/components/spain_recap_scrolly";
import SanFranciscoPhotoMap from "@/components/san_francisco_photo_map";

const decisionTreeMarker = '<div data-decision-tree-growth></div>';

export default function PostContent({ post }) {
  const { previous, next } = getAdjacentPosts(post);
  const relatedPosts = getRelatedPosts(post);
  const isSpainRecap = post.seriesSlug === "teaching" && post.slug === "spain-recap";
  const isSanFrancisco = post.seriesSlug === "travel" && post.slug === "day-in-sf";
  const allowedTags = new Set(["consulting", "teaching", "research", "travel"]);
  const visibleTags = post.tags.filter((tag, index, tags) => {
    const key = tag.toLowerCase();
    return allowedTags.has(key) && tags.findIndex((candidate) => candidate.toLowerCase() === key) === index;
  });
  const seriesHref = post.landingHref || (post.archived ? `/${post.legacyBase}` : `/blog/${post.seriesSlug}`);
  const backHref = post.isSeries ? seriesHref : `/manalogue/${post.subjectSlug}`;
  const postContentSections = post.contentHtml.split(decisionTreeMarker);

  function renderPostBody() {
    if (postContentSections.length === 1) {
      return <article className="post-body" dangerouslySetInnerHTML={{ __html: post.contentHtml }} />;
    }

    return (
      <article className="post-body">
        {postContentSections.map((section, index) => (
          <div key={`post-section-${index}`}>
            {section ? <div dangerouslySetInnerHTML={{ __html: section }} /> : null}
            {index < postContentSections.length - 1 ? <DecisionTreeGrowth /> : null}
          </div>
        ))}
      </article>
    );
  }

  return (
    <main className="page-shell post-shell">
      <div className="reading-progress" aria-hidden="true" />
      <ContextBackLink fallbackHref={backHref} />
      <p className="eyebrow">{post.isSeries ? post.seriesTitle : post.subjectTitle}</p>
      <h1>{post.title}</h1>
      <div className="post-meta">
        {post.date ? (
          <span>
            {new Date(`${post.date}T00:00:00`).toLocaleDateString("en-US", {
              year: "numeric",
              month: "long",
              day: "numeric"
            })}
          </span>
        ) : null}
        <span>{isSanFrancisco ? "An interactive photo journey" : `${post.readingMinutes} min read`}</span>
      </div>
      {visibleTags.length > 0 ? (
        <div className="post-tag-row" aria-label="Post tags">
          {visibleTags.map((tag) => (
            <TopicPill key={tag}>{tag}</TopicPill>
          ))}
        </div>
      ) : null}
      {isSanFrancisco ? <SanFranciscoPhotoMap /> : isSpainRecap ? (
        <SpainRecapScrolly />
      ) : (
        <div className="post-content-grid">
          {renderPostBody()}
          <aside className="post-related-panel" aria-labelledby="post-related-heading">
            <h2 id="post-related-heading">Keep reading</h2>
            {relatedPosts.length > 0 ? (
              <ul className="post-related-list">
                {relatedPosts.map((related) => (
                  <li key={related.href}>
                    <Link href={related.href}>
                      {related.previewImage ? (
                        <ResponsiveImage
                          className="post-related-thumbnail"
                          src={related.previewImage}
                          sizes="(max-width: 760px) 112px, 96px"
                          width={112}
                          height={63}
                        />
                      ) : null}
                      <span className="post-related-copy">
                        <strong>{related.title}</strong>
                        <small>{related.readingMinutes} min read</small>
                      </span>
                    </Link>
                  </li>
                ))}
              </ul>
            ) : null}
            <Link className="post-related-archive" href={backHref}>
              More from {post.isSeries ? post.collectionTitle : post.subjectTitle} <span aria-hidden="true">→</span>
            </Link>
          </aside>
        </div>
      )}
      <nav className="post-nav" aria-label="Post navigation">
        {previous ? (
          <Link href={previous.href}>
            <span>Previous</span>
            {previous.title}
          </Link>
        ) : (
          <span />
        )}
        {next ? (
          <Link href={next.href}>
            <span>Next</span>
            {next.title}
          </Link>
        ) : (
          <span />
        )}
      </nav>
    </main>
  );
}
