const express = require('express');
const router = express.Router()

let posts = [

]

//  GET all posts
router.get('/', (req, res) => {
    res.json(posts)
})
//
router.get('/:id', (req, res) => {
    const post = posts.find(p => p.id === parseInt(req.params.id));

    if(!post) {
        return res.status (404).json({message:"Post not found"})
    }
    res.post()

}) 

//Create a book post, the C of CRUD in this code

router.post('/', (req,res) => {
    const newPost = {
        id: post.length + 1,
        author:req.body.author,
        username:req.body.username,
        content:req.body.content,
        timestamp:'Just Now',
        likes:0,
        comment:0,
        reshare:0
    }
    posts.push(newPost);
    res.status(201).json(newPost);
})
//Update a post, the U from CRUD in this code
router.put('/:id', (req, res) => {
  const post = posts.find(p => p.id === parseInt(req.params.id));
  if (!post) {
    return res.status(404).json({ message: 'Post not found' });
  }
  
  post.content = req.body.content || post.content;
  res.json(post);
});

//Delete a post

router.delete('/:id', (req, res) => {
  const postIndex = posts.findIndex(p => p.id === parseInt(req.params.id));
  if (postIndex === -1) {
    return res.status(404).json({ message: 'Post not found' });
  }
  
  posts.splice(postIndex, 1);
  res.json({ message: 'Post deleted successfully' });
});

module.exports = router;