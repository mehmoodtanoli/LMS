import ApiResponse from "../utils/ApiResponse.js";
import {
  listAdminAnnouncements,
  getAdminAnnouncement,
  createAnnouncement,
  updateAnnouncement,
  deleteAnnouncement,
  listActiveAnnouncements,
  listPastAnnouncements,
  dismissAnnouncement,
} from "../services/announcement.service.js";

const adminList = async (req, res) => {
  const result = await listAdminAnnouncements({ query: req.query });
  return res.status(200).json(
    new ApiResponse(
      200,
      "Announcements fetched.",
      { announcements: result.announcements },
      result.meta,
    ),
  );
};

const adminGet = async (req, res) => {
  const announcement = await getAdminAnnouncement({
    announcementId: req.params.id,
  });
  return res.status(200).json(
    new ApiResponse(200, "Announcement fetched.", { announcement }),
  );
};

const adminCreate = async (req, res) => {
  const announcement = await createAnnouncement({
    actor: req.user,
    data: req.body,
  });
  return res.status(201).json(
    new ApiResponse(201, "Announcement created.", { announcement }),
  );
};

const adminUpdate = async (req, res) => {
  const announcement = await updateAnnouncement({
    actor: req.user,
    announcementId: req.params.id,
    data: req.body,
  });
  return res.status(200).json(
    new ApiResponse(200, "Announcement updated.", { announcement }),
  );
};

const adminDelete = async (req, res) => {
  const result = await deleteAnnouncement({
    actor: req.user,
    announcementId: req.params.id,
  });
  return res.status(200).json(new ApiResponse(200, "Announcement deleted.", result));
};

const activeList = async (req, res) => {
  const announcements = await listActiveAnnouncements({ actor: req.user });
  return res.status(200).json(
    new ApiResponse(200, "Active announcements fetched.", { announcements }),
  );
};

const pastList = async (req, res) => {
  const result = await listPastAnnouncements({
    actor: req.user,
    query: req.query,
  });
  return res.status(200).json(
    new ApiResponse(
      200,
      "Past announcements fetched.",
      { announcements: result.announcements },
      result.meta,
    ),
  );
};

const dismiss = async (req, res) => {
  const result = await dismissAnnouncement({
    actor: req.user,
    announcementId: req.params.id,
  });
  return res.status(200).json(
    new ApiResponse(200, "Announcement dismissed.", result),
  );
};

export {
  adminList,
  adminGet,
  adminCreate,
  adminUpdate,
  adminDelete,
  activeList,
  pastList,
  dismiss,
};
