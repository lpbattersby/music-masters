import SongPlaylist from "../song-playlist";

export default function TestVotePage() {
  const mockSongs = [
    {
      submissionId: "1",
      songUrl: "https://soundcloud.com/test-user/test-song-1",
      displayName: "Test User 1",
    },
    {
      submissionId: "2",
      songUrl: "https://soundcloud.com/test-user/test-song-2",
      displayName: "Test User 2",
    },
  ];

  return (
    <div style={{ padding: "20px" }}>
      <h1>Test Vote Page</h1>
      <SongPlaylist songs={mockSongs} revealNames={false} />
    </div>
  );
}
