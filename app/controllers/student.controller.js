const db = require("../../db/models");
const Student = db.Student;
const User = db.User;
const Errors = require("../utils/customErrors");

exports.completeStudentProfile = async (req, res) => {
  try {
    const userId = req.user.userId;
    const universityId = req.params.universityId;
    const { bio, level, futureSpeciality, instagram, location } = req.body;

    const student = await Student.findOne({ where: { userId } });

    if (!student) {
      const error = Errors.NotFoundError("Student", userId);
      return res.status(error.status).send({ message: error.message });
    }

    if (req.file && req.file.location) {
      student.profilePicture = req.file.location;
    }

    await student.update({
      bio,
      level,
      futureSpeciality,
      instagram,
      location,
      profilePicture: student.profilePicture,
      universityId,
      updatedBy: userId,
    });

    return res.status(200).send({
      message: "Student profile updated successfully!",
      data: student,
    });
  } catch (error) {
    res.status(500).send({
      message: error.message,
    });
  }
};

exports.getStudentProfile = async (req, res) => {
  try {
    const userId = req.user.userId;

    const student = await Student.findOne({ where: { userId } });

    if (!student) {
      const error = Errors.NotFoundError("Student", userId);
      return res.status(error.status).send({ message: error.message });
    }

    res.status(200).send({
      message: "Student profile retrieved successfully!",
      data: student,
    });
  } catch (error) {
    res.status(500).send({ message: error.message });
  }
};
