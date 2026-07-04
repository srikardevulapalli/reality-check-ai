import os
import asyncio
import httpx
from typing import List, Optional
from schemas import SearchResult


class TavilySearch:
    """Tavily search client — purpose-built for LLM agents."""

    def __init__(self):
        self.api_key = os.getenv("TAVILY_API_KEY", "")
        self.base_url = "https://api.tavily.com/search"

    async def search(self, query: str, max_results: int = 5) -> List[SearchResult]:
        if not self.api_key:
            return await self._fallback_search(query, max_results)

        payload = {
            "api_key": self.api_key,
            "query": query,
            "search_depth": "advanced",
            "include_answer": True,
            "max_results": max_results,
            "include_raw_content": False,
        }

        async with httpx.AsyncClient(timeout=15.0) as client:
            try:
                resp = await client.post(self.base_url, json=payload)
                resp.raise_for_status()
                data = resp.json()
                results = []
                for r in data.get("results", []):
                    results.append(SearchResult(
                        url=r.get("url", ""),
                        title=r.get("title", ""),
                        snippet=r.get("content", "")[:500],
                        score=r.get("score", None),
                    ))
                return results
            except Exception as e:
                print(f"Tavily search failed: {e}")
                return await self._fallback_search(query, max_results)

    async def _fallback_search(self, query: str, max_results: int = 5) -> List[SearchResult]:
        """DuckDuckGo instant answers as no-auth fallback."""
        encoded = httpx.URL("https://api.duckduckgo.com/").copy_with(
            params={"q": query, "format": "json", "no_html": "1", "skip_disambig": "1"}
        )
        async with httpx.AsyncClient(timeout=10.0) as client:
            try:
                resp = await client.get(str(encoded), follow_redirects=True)
                data = resp.json()
                results = []
                abstract = data.get("AbstractText", "")
                if abstract:
                    results.append(SearchResult(
                        url=data.get("AbstractURL", "https://duckduckgo.com"),
                        title=data.get("Heading", query),
                        snippet=abstract[:500],
                    ))
                for topic in data.get("RelatedTopics", [])[:max_results - 1]:
                    if isinstance(topic, dict) and "Text" in topic:
                        results.append(SearchResult(
                            url=topic.get("FirstURL", "https://duckduckgo.com"),
                            title=topic.get("Text", "")[:80],
                            snippet=topic.get("Text", "")[:400],
                        ))
                if not results:
                    results.append(SearchResult(
                        url="https://duckduckgo.com",
                        title=f"Search: {query}",
                        snippet="No structured results found. Please add a Tavily API key for better results.",
                    ))
                return results[:max_results]
            except Exception as e:
                print(f"Fallback search failed: {e}")
                return [SearchResult(
                    url="https://duckduckgo.com",
                    title=f"Search: {query}",
                    snippet="Search unavailable. Please configure a Tavily API key for real-time web search.",
                )]

    def build_search_query(self, claim_text: str, topic: str) -> str:
        """Build an optimized search query for a claim."""
        return f"{topic} {claim_text} statistics data evidence 2024"


async def batch_search(
    searcher: TavilySearch,
    queries: List[tuple],  # list of (claim_id, claim_text, topic)
    concurrency: int = 3,
) -> dict:
    """Run searches with concurrency control."""
    semaphore = asyncio.Semaphore(concurrency)

    async def search_one(claim_id: str, claim_text: str, topic: str):
        async with semaphore:
            query = searcher.build_search_query(claim_text, topic)
            results = await searcher.search(query, max_results=4)
            return claim_id, query, results

    tasks = [search_one(cid, ct, tp) for cid, ct, tp in queries]
    gathered = await asyncio.gather(*tasks, return_exceptions=True)

    output = {}
    for item in gathered:
        if isinstance(item, Exception):
            continue
        cid, query, results = item
        output[cid] = {"query": query, "results": results}
    return output
