const MESSAGES: Record<string, string> = {
  INVALID_PIN: 'Mã PIN phải gồm đúng 4 chữ số.',
  ROOM_NOT_FOUND: 'Không tìm thấy phòng. Kiểm tra lại mã PIN nhé.',
  ROOM_ALREADY_STARTED: 'Phòng này đã bắt đầu đua rồi.',
  INVALID_NICKNAME: 'Tên phải có từ 1 đến 20 ký tự.',
  INVALID_PET: 'Hãy chọn một linh vật trước khi vào phòng.',
  ROOM_FULL: 'Phòng đã đủ 8 tay đua.',
  NICKNAME_TAKEN: 'Tên này đã có người dùng, thử tên khác nhé.',
  QUESTION_SET_NOT_FOUND: 'Bộ câu hỏi không tồn tại.',
  INVALID_CREATE_ROOM_PAYLOAD: 'Thông tin tạo phòng chưa hợp lệ.',
  INTERNAL_ERROR: 'Máy chủ gặp lỗi, thử lại nhé.',
  INVALID_REJOIN_PAYLOAD: 'Không thể khôi phục phiên đua.',
  PLAYER_SESSION_NOT_FOUND: 'Phiên đua không còn tồn tại, hãy vào lại phòng.',
  NOT_RACING: 'Trận đua chưa bắt đầu.',
  PLAYER_FINISHED: 'Bạn đã về đích rồi.',
  ALREADY_ANSWERED: 'Câu này đã được trả lời.',
  QUESTION_NOT_FOUND: 'Không tìm thấy câu hỏi.',
  INVALID_ANSWER_PAYLOAD: 'Câu trả lời không hợp lệ.',
  INVALID_QUESTION_SET_PAYLOAD: 'Thông tin bộ đề chưa hợp lệ.',
  INVALID_SET_TITLE: 'Tên bộ đề phải có từ 1 đến 100 ký tự.',
  INVALID_LANGUAGE: 'Ngôn ngữ bộ đề chưa hợp lệ.',
  INVALID_EDIT_CODE_FORMAT: 'Mã chỉnh sửa phải gồm đúng 4 chữ số.',
  INVALID_EDIT_CODE: 'Mã chỉnh sửa không đúng.',
  QUESTION_SET_NOT_EDITABLE: 'Bộ đề mặc định không thể chỉnh sửa.',
  TOO_FEW_QUESTIONS: 'Bộ đề cần ít nhất 5 câu hỏi.',
  TOO_MANY_QUESTIONS: 'Bộ đề tối đa 100 câu hỏi.',
  INVALID_QUESTIONS: 'Có câu hỏi chưa đủ nội dung hoặc đáp án.',
  SOCKET_CONNECT_TIMEOUT: 'Không kết nối được máy chủ. Kiểm tra mạng rồi thử lại.',
  SOCKET_ACK_TIMEOUT: 'Máy chủ phản hồi chậm, thử lại nhé.',
};

export function errorMessage(code?: string): string {
  if (!code) {
    return 'Có lỗi xảy ra, thử lại nhé.';
  }

  return MESSAGES[code] ?? MESSAGES.INTERNAL_ERROR ?? 'Có lỗi xảy ra, thử lại nhé.';
}

export function isConnectionError(error: unknown): boolean {
  const message = error instanceof Error ? error.message : String(error);
  return message.startsWith('SOCKET_');
}
